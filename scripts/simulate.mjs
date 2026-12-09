#!/usr/bin/env node
/**
 * 退休人生模拟器 CLI（二级边界：scripts/，只通过 src/sim/index.ts 调用引擎）。
 *
 * 用法见 `node scripts/simulate.mjs --help`；内置场景固定放在 scenarios/*.json。
 * 纯本地：不联网、不读写引擎内部文件、不上传任何数据。
 */
import { registerHooks } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Node 原生 TS 类型擦除要求显式扩展名；引擎内部 import './types' 是扩展名省略的，
// 这里用同步 resolver 补 .ts，让 .mjs 直接调用 src/sim/ 的公开入口，无需额外构建。
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        try {
          return nextResolve(`${specifier}.ts`, context)
        } catch {
          // 保持原始错误，避免掩盖真实缺失模块。
        }
      }
      throw error
    }
  },
})

const sim = await import('../src/sim/index.ts')

const {
  DEFAULT_MONTE_CARLO,
  PRESET_IDS,
  SPEND_TIER_FACTORS,
  SimInputError,
  createPreset,
  normalizeSimInput,
  runMonteCarlo,
  scanEarliestRetireAge,
  simulate,
} = sim

const ROOT_DIR = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const SCENARIO_DIR = path.join(ROOT_DIR, 'scenarios')
const SCHEMA_VERSION = 'retire-sim.cli.v1'
const DEFAULT_SCAN_PATHS = 2000
const DEFAULT_PRESET = 'base'
const SPEND_TIERS = ['home', 'nearby', 'travel']
const SPEND_TIER_LABELS = { home: '宅家', nearby: '周边', travel: '旅居' }
const PRESET_ALIASES = new Map([
  ['conservative', 'conservative'],
  ['保守', 'conservative'],
  ['base', 'base'],
  ['basic', 'base'],
  ['基准', 'base'],
  ['optimistic', 'optimistic'],
  ['乐观', 'optimistic'],
])
const DISCLAIMER =
  '教育性模拟，不构成投资建议。不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机。'

class CliError extends Error {
  constructor(message, exitCode = 2, extra = {}) {
    super(message)
    this.name = 'CliError'
    this.exitCode = exitCode
    this.extra = extra
  }
}

/* -------------------------------------------------------------------------- */
/* 参数与配置                                                                   */
/* -------------------------------------------------------------------------- */

function parseArgs(argv) {
  const options = {
    preset: null,
    inputFile: null,
    all: false,
    format: 'table',
    outFile: null,
    paths: null,
    seed: null,
    targetSuccessRate: null,
    spendTier: 'home',
    scanPaths: null,
    scanFrom: null,
    scanTo: null,
    scanStep: null,
    tiers: true,
    timestamp: true,
    quiet: false,
    help: false,
    listPresets: false,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token.startsWith('--')) {
      throw new CliError(`无法识别的参数：${token}`)
    }

    let key = token.slice(2)
    let value
    const equalsIndex = key.indexOf('=')
    if (equalsIndex >= 0) {
      value = key.slice(equalsIndex + 1)
      key = key.slice(0, equalsIndex)
    }

    const takeValue = () => {
      if (value !== undefined) {
        return value
      }
      const next = argv[index + 1]
      if (next === undefined || next.startsWith('--')) {
        throw new CliError(`参数 --${key} 需要一个值`)
      }
      index += 1
      return next
    }

    switch (key) {
      case 'help':
      case 'h':
        options.help = true
        break
      case 'list-presets':
        options.listPresets = true
        break
      case 'preset':
      case 'scenario':
        options.preset = takeValue()
        break
      case 'input':
        options.inputFile = takeValue()
        break
      case 'all':
        options.all = true
        break
      case 'format':
        options.format = takeValue()
        break
      case 'json':
        options.format = 'json'
        break
      case 'out':
        options.outFile = takeValue()
        break
      case 'paths':
        options.paths = parseIntegerFlag(takeValue(), '--paths', 1, 1_000_000)
        break
      case 'seed':
        options.seed = parseIntegerFlag(takeValue(), '--seed', Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
        if (!Number.isSafeInteger(options.seed)) {
          throw new CliError('--seed 必须是安全整数')
        }
        break
      case 'target':
      case 'target-success-rate':
        options.targetSuccessRate = parseNumberFlag(takeValue(), '--target-success-rate', 0, 1, true)
        break
      case 'tier':
      case 'spend-tier':
        options.spendTier = takeValue()
        break
      case 'scan-paths':
        options.scanPaths = parseIntegerFlag(takeValue(), '--scan-paths', 1, 1_000_000)
        break
      case 'scan-from':
        options.scanFrom = parseIntegerFlag(takeValue(), '--scan-from', 0, 120)
        break
      case 'scan-to':
        options.scanTo = parseIntegerFlag(takeValue(), '--scan-to', 0, 120)
        break
      case 'scan-step':
        options.scanStep = parseIntegerFlag(takeValue(), '--scan-step', 1, 10)
        break
      case 'no-scan':
        options.scanPaths = 0
        break
      case 'no-tiers':
        options.tiers = false
        break
      case 'no-timestamp':
        options.timestamp = false
        break
      case 'quiet':
        options.quiet = true
        break
      default:
        throw new CliError(`未知参数：--${key}（用 --help 查看用法）`)
    }
  }

  if (!['table', 'json', 'both'].includes(options.format)) {
    throw new CliError(`--format 只能是 table、json 或 both，收到 ${options.format}`)
  }
  if (!SPEND_TIERS.includes(options.spendTier)) {
    throw new CliError(`--tier 只能是 ${SPEND_TIERS.join(' / ')}，收到 ${options.spendTier}`)
  }
  if (options.preset !== null) {
    const resolved = PRESET_ALIASES.get(options.preset)
    if (!resolved) {
      throw new CliError(`未知预设 ${options.preset}；可选：conservative / base / optimistic（或 保守 / 基准 / 乐观）`)
    }
    options.preset = resolved
  }
  if (options.all && options.inputFile) {
    throw new CliError('--all 不能与 --input 同时使用')
  }
  if (options.inputFile && options.preset) {
    throw new CliError('--preset 与 --input 只能二选一')
  }
  if (options.scanPaths !== null && options.scanPaths === 0) {
    // --no-scan 显式关闭；保留 0 供 resolveScanConfig 判断。
  }

  return options
}

function parseIntegerFlag(raw, name, min, max) {
  if (!/^-?\d+$/.test(String(raw))) {
    throw new CliError(`${name} 必须是整数，收到 ${raw}`)
  }
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new CliError(`${name} 超出允许范围 [${min}, ${max}]：${raw}`)
  }
  return value
}

function parseNumberFlag(raw, name, min, max, exclusiveMin = false) {
  const value = Number(raw)
  const lowerOk = exclusiveMin ? value > min : value >= min
  if (!Number.isFinite(value) || !lowerOk || value > max) {
    throw new CliError(`${name} 必须是 ${exclusiveMin ? '(' : '['}${min}, ${max}] 之间的数字，收到 ${raw}`)
  }
  return value
}

async function readJsonFile(filePath) {
  let text
  try {
    text = await readFile(filePath, 'utf8')
  } catch (error) {
    throw new CliError(`读取 JSON 失败：${filePath}（${error.message}）`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new CliError(`JSON 解析失败：${filePath}（${error.message}）`)
  }
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 支持的配置形状：
 * 1. 纯 SimInput（scenarios/*.json 与 spec §3.4 一致，seed/paths 在 mc 里）
 * 2. { input: SimInput, seed?, paths?, description? } 包装式（方便脚本生成）
 */
function parseScenarioDocument(document, sourcePath) {
  if (!isPlainObject(document)) {
    throw new CliError(`场景配置必须是 JSON 对象：${sourcePath}`)
  }

  let input
  let seed
  let paths

  if (document.input !== undefined) {
    if (!isPlainObject(document.input)) {
      throw new CliError(`场景配置的 input 必须是对象：${sourcePath}`)
    }
    input = document.input
    seed = document.seed
    paths = document.paths
  } else {
    input = { ...document }
    seed = input.seed
    paths = input.paths
    delete input.seed
    delete input.paths
    delete input.description
    delete input.schemaVersion
  }

  if (seed !== undefined && !Number.isSafeInteger(seed)) {
    throw new CliError(`场景配置的 seed 必须是安全整数：${sourcePath}`)
  }
  if (paths !== undefined && (!Number.isInteger(paths) || paths < 1)) {
    throw new CliError(`场景配置的 paths 必须是 ≥1 的整数：${sourcePath}`)
  }

  return { input, seed, paths }
}

async function loadPreset(id) {
  const filePath = path.join(SCENARIO_DIR, `${id}.json`)
  const document = await readJsonFile(filePath)
  const parsed = parseScenarioDocument(document, filePath)

  // 固定 JSON 是 CLI 的场景 owner；presets.ts 是引擎/UI 的 owner。
  // 两份参数必须完全一致，否则在入口就失败，避免 golden 漂移。
  if (stableStringify(parsed.input) !== stableStringify(createPreset(id))) {
    throw new CliError(
      `内置场景文件与 src/sim/presets.ts 不一致：${relativeToRoot(filePath)}。` +
        '请同步两边（presets.ts 为引擎 owner），不要只改一处。',
    )
  }

  return {
    ...parsed,
    scenario: {
      id,
      label: parsed.input.label ?? id,
      preset: id,
      source: { kind: 'preset', path: relativeToRoot(filePath) },
    },
  }
}

async function loadInputFile(filePath) {
  const absolutePath = path.resolve(process.cwd(), filePath)
  const document = await readJsonFile(absolutePath)
  const parsed = parseScenarioDocument(document, absolutePath)
  return {
    ...parsed,
    scenario: {
      id: parsed.input.id ?? path.basename(absolutePath, path.extname(absolutePath)),
      label: parsed.input.label ?? '自定义情景',
      preset: null,
      source: { kind: 'file', path: absolutePath },
    },
  }
}

/* -------------------------------------------------------------------------- */
/* 模拟与聚合                                                                   */
/* -------------------------------------------------------------------------- */

function runScenario({ input, seed, paths, spendTier, options }) {
  let normalized
  try {
    normalized = normalizeSimInput(input)
  } catch (error) {
    throw toCliSimError(error)
  }

  const effectiveSeed = options.seed ?? seed ?? normalized.mc.seed
  const effectivePaths = options.paths ?? paths ?? normalized.mc.paths
  const effectiveTarget = options.targetSuccessRate ?? normalized.targetSuccessRate
  if (!Number.isSafeInteger(effectiveSeed)) {
    throw new CliError('seed 必须是安全整数')
  }
  if (!Number.isInteger(effectivePaths) || effectivePaths < 1 || effectivePaths > 1_000_000) {
    throw new CliError('paths 必须是 1 到 1,000,000 之间的整数')
  }

  const baseRunOptions = {
    seed: effectiveSeed,
    paths: effectivePaths,
    targetSuccessRate: effectiveTarget,
  }

  const tierOrder = options.tiers
    ? [spendTier, ...SPEND_TIERS.filter((tier) => tier !== spendTier)]
    : [spendTier]

  const tierResults = new Map()
  logProgress(
    options,
    `运行 ${normalized.label ?? normalized.id}（${effectivePaths.toLocaleString('en-US')} 路径，seed=${effectiveSeed}）`,
  )
  for (const tier of tierOrder) {
    logProgress(options, `  资产曲线/成功率：${SPEND_TIER_LABELS[tier]}档`)
    const result = runMonteCarlo(input, {
      ...baseRunOptions,
      retireAge: normalized.planRetireAge,
      spendTier: tier,
    })
    tierResults.set(tier, result)
  }

  const mainResult = tierResults.get(spendTier)
  if (!mainResult) {
    throw new Error(`内部错误：缺少 ${spendTier} 档结果`)
  }

  let earliestRetireAge = null
  if (options.scanPaths !== 0) {
    const scanConfig = resolveScanConfig(normalized, options, effectivePaths)
    logProgress(
      options,
      `  最早退休年龄扫描：${scanConfig.from}–${scanConfig.to} 岁，每 ${scanConfig.step} 岁，` +
        `${scanConfig.paths.toLocaleString('en-US')} 路径（共同随机数）`,
    )
    earliestRetireAge = scanEarliestRetireAge(input, {
      seed: effectiveSeed,
      paths: scanConfig.paths,
      from: scanConfig.from,
      to: scanConfig.to,
      step: scanConfig.step,
      targetSuccessRate: effectiveTarget,
      spendTier,
      onProgress: (done, total) => {
        if (done === total || done % 10 === 0) {
          logProgress(options, `    扫描进度 ${done}/${total}`)
        }
      },
    })
  }

  const budgetTiers = tierOrder.map((tier) => {
    const result = tierResults.get(tier)
    const factor = SPEND_TIER_FACTORS[tier]
    return {
      tier,
      label: SPEND_TIER_LABELS[tier],
      factor,
      monthlySpendReal: round(normalized.monthlySpendRetireBase * factor, 2),
      successCount: result.successCount,
      successRate: round(result.successRate, 6),
      successAtTarget: result.successAtTarget,
      pathFingerprint: result.pathFingerprint,
    }
  })

  const highestAchievableTier = [...budgetTiers]
    .filter((entry) => entry.successAtTarget)
    .sort((left, right) => right.factor - left.factor)[0]?.tier ?? null

  const fanChart = mainResult.fanChart
  const assetsAt80 =
    fanChart.find((point) => point.age === 80) ??
    fanChart.reduce((closest, point) =>
      Math.abs(point.age - 80) < Math.abs(closest.age - 80) ? point : closest,
    )

  const generatedAt = options.timestamp ? new Date().toISOString() : null
  // warnings 的 owner 是引擎；CLI 只回显确定性路径产生的提示，不复制规则。
  const warnings = simulate(input).warnings

  return {
    scenario: null, // 由调用方填充，避免重复拷贝
    config: {
      seed: effectiveSeed,
      paths: effectivePaths,
      targetSuccessRate: effectiveTarget,
      spendTier,
      tierRuns: tierOrder,
      scan: earliestRetireAge?.scan ?? null,
    },
    assumptions: {
      currency: 'CNY',
      valueBasis: 'fanChart/terminal 默认今日购买力（实际值）；fanChartNominal 为名义值',
      returnBasis: 'returns.*.mean 为名义年化费前收益；feeRate 按月对月初总资产计提一次',
      feeRate: normalized.feeRate,
      feeNote:
        '若收益率来自基金页面展示的计提后年化，请把 feeRate 设为 0；本脚本引用输入值，不再二次扣费（fund-daily / fund-analyzer 口径）。',
      health: normalized.health,
      guardrails: normalized.guardrails,
      withdrawalTaxRate: normalized.withdrawalTaxRate,
      scanBasis:
        '共同随机数：每个候选退休年龄复用同一 seed 的 finance:i / health:i 子流；逐路径最早可行年龄只统计扫描路径。',
    },
    result: {
      retireAge: mainResult.retireAge,
      successRate: round(mainResult.successRate, 6),
      successCount: mainResult.successCount,
      targetSuccessRate: mainResult.targetSuccessRate,
      successAtTarget: mainResult.successAtTarget,
      terminal: mainResult.terminal,
      terminalNominal: mainResult.terminalNominal,
      assetsAt80,
      fanChart,
      fanChartNominal: mainResult.fanChartNominal,
      depletion: mainResult.depletion,
      health: mainResult.health,
      withdrawal: mainResult.withdrawal,
      earliestRetireAge,
      budgetTiers,
      highestAchievableTier,
      warnings,
      pathFingerprint: mainResult.pathFingerprint,
    },
    meta: {
      engineVersion: mainResult.meta.engineVersion,
      seed: effectiveSeed,
      paths: effectivePaths,
      deterministic: true,
      generatedAt,
    },
  }
}

function resolveScanConfig(normalized, options, paths) {
  const defaultFrom = normalized.currentAge
  const defaultTo = Math.min(normalized.endAge - 1, normalized.planRetireAge + 20)
  const from = options.scanFrom ?? defaultFrom
  const to = options.scanTo ?? defaultTo
  const step = options.scanStep ?? 1
  const scanPaths = options.scanPaths ?? Math.min(paths, DEFAULT_SCAN_PATHS)

  if (from < normalized.currentAge) {
    throw new CliError(`--scan-from 不能小于当前年龄 ${normalized.currentAge}`)
  }
  if (to > normalized.endAge - 1) {
    throw new CliError(`--scan-to 不能大于 ${normalized.endAge - 1}（模拟终点前一年）`)
  }
  if (from > to) {
    throw new CliError(`--scan-from (${from}) 不能大于 --scan-to (${to})`)
  }
  if (!Number.isInteger(scanPaths) || scanPaths < 1 || scanPaths > 1_000_000) {
    throw new CliError('--scan-paths 必须是 1 到 1,000,000 之间的整数')
  }

  return { from, to, step, paths: scanPaths }
}

/* -------------------------------------------------------------------------- */
/* 输出                                                                         */
/* -------------------------------------------------------------------------- */

function buildScenarioPayload(run, scenario, generatedAt) {
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    scenario,
    config: run.config,
    assumptions: run.assumptions,
    result: run.result,
    meta: { ...run.meta, generatedAt },
    disclaimer: DISCLAIMER,
  }
}

function buildAllPayload(runs, generatedAt) {
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    runs,
    disclaimer: DISCLAIMER,
  }
}

function printSummary(payload) {
  const { scenario, config, result, assumptions } = payload
  const lines = []
  lines.push('')
  lines.push(`退休人生模拟器 · ${scenario.label}（${scenario.id}）`)
  lines.push(
    `场景来源 ${scenario.source.path}（${scenario.source.kind === 'preset' ? '内置预设' : '自定义 JSON'}）`,
  )
  lines.push(
    `seed ${config.seed} · 路径 ${config.paths.toLocaleString('en-US')} · ` +
      `目标成功率 ${formatPct(config.targetSuccessRate)} · 预算档 ${SPEND_TIER_LABELS[config.spendTier]}`,
  )
  const endAge = result.fanChart[result.fanChart.length - 1]?.age ?? result.assetsAt80.age
  lines.push('─'.repeat(72))
  lines.push(
    `计划退休年龄成功率      ${formatPct(result.successRate)}（${result.successCount.toLocaleString('en-US')} / ` +
      `${config.paths.toLocaleString('en-US')}；计划 ${result.retireAge} 岁退休）` +
      `${result.successAtTarget ? ' ✓ 达标' : ' · 未达标'}`,
  )
  lines.push(
    `${endAge} 岁终值（实际）       P10 ${formatMoney(result.terminal.p10)} | ` +
      `P50 ${formatMoney(result.terminal.p50)} | P90 ${formatMoney(result.terminal.p90)}`,
  )
  lines.push(
    `${result.assetsAt80.age} 岁资产（实际）       P10 ${formatMoney(result.assetsAt80.p10)} | ` +
      `P50 ${formatMoney(result.assetsAt80.p50)} | P90 ${formatMoney(result.assetsAt80.p90)}`,
  )

  const earliest = result.earliestRetireAge
  if (earliest) {
    const p = earliest.percentiles
    lines.push(
      `最早退休年龄（路径）    P10 ${formatAge(p.p10)} | P50 ${formatAge(p.p50)} | P90 ${formatAge(p.p90)}` +
        `（可行路径 ${formatPct(earliest.feasibleShare)}，无法退休 ${formatPct(earliest.infeasible.share)}）`,
    )
    lines.push(
      `最早达标年龄（聚合）    ${
        earliest.targetAge === null
          ? '无（扫描范围内未达到目标）'
          : formatAge(earliest.targetAge)
      }（成功率 ≥ ${formatPct(earliest.targetSuccessRate)}；` +
        `扫描 ${earliest.scan.from}–${earliest.scan.to} 岁 / ${earliest.scan.paths.toLocaleString('en-US')} 路径）`,
    )
    lines.push(`逐路径最早年龄分布      ${formatDistribution(earliest)}`)
    lines.push(`成功率-年龄（抽样）     ${formatSuccessCurve(earliest.successByAge, earliest.scan.step)}`)
  } else {
    lines.push('最早退休年龄            本次运行已关闭扫描（--no-scan）')
  }

  lines.push(
    `耗尽年龄（失败路径）    ${
      result.depletion.failedPaths === 0
        ? '无失败路径'
        : `P10 ${formatAge(result.depletion.p10)} | P50 ${formatAge(result.depletion.p50)} | ` +
          `P90 ${formatAge(result.depletion.p90)}（失败 ${result.depletion.failedPaths.toLocaleString('en-US')} 条）`
    }`,
  )
  lines.push(
    `自由年数                P10 ${formatYears(result.health.freeYears.p10)} | ` +
      `P50 ${formatYears(result.health.freeYears.p50)} | P90 ${formatYears(result.health.freeYears.p90)}`,
  )
  lines.push(
    `需照护年数              P10 ${formatYears(result.health.careYears.p10)} | ` +
      `P50 ${formatYears(result.health.careYears.p50)} | P90 ${formatYears(result.health.careYears.p90)}` +
      `（需照护路径 ${formatPct(result.health.careShare)}；仅需照护 P50 ${formatYears(
        result.health.careYearsIfNeeded?.p50 ?? null,
      )}）`,
  )

  lines.push('退休生活预算档（计划年龄）')
  for (const tier of result.budgetTiers) {
    lines.push(
      `  ${SPEND_TIER_LABELS[tier.tier]}  ${tier.monthlySpendReal.toLocaleString('en-US')} 元/月  ` +
        `成功率 ${formatPct(tier.successRate)} ${tier.successAtTarget ? '✓ 达标' : '· 未达标'}`,
    )
  }
  lines.push(
    `  当前可达最高档：${result.highestAchievableTier ? SPEND_TIER_LABELS[result.highestAchievableTier] : '无'}`,
  )
  lines.push(
    `提取策略                ${result.withdrawal.strategy}` +
      `（guardrails ${result.withdrawal.guardrailsEnabled ? 'on' : 'off'}；` +
      `期末支出系数 ${result.withdrawal.minFinalSpendFactor.toFixed(2)}–${result.withdrawal.maxFinalSpendFactor.toFixed(2)}）`,
  )
  lines.push(
    `收益/费率口径           输入 returns 为名义年化费前，feeRate ${formatPct(assumptions.feeRate)} 按月计提；` +
      '若用页面展示年化（已计提）须设 feeRate=0，禁止二次扣费',
  )
  if (result.warnings.length > 0) {
    lines.push('输入提示')
    for (const warning of result.warnings) {
      lines.push(`  - ${warning}`)
    }
  }
  lines.push(`逐路径指纹              ${result.pathFingerprint}`)
  lines.push('─'.repeat(72))
  lines.push(`免责声明：${DISCLAIMER}`)
  lines.push('')
  process.stdout.write(`${lines.join('\n')}\n`)
}

function formatSuccessCurve(successByAge, step) {
  if (successByAge.length === 0) {
    return '—'
  }
  const maxPoints = 8
  const every = Math.max(1, Math.ceil(successByAge.length / maxPoints))
  const picked = successByAge.filter((entry, index) => index % every === 0 || index === successByAge.length - 1)
  return picked.map((entry) => `${entry.age}岁 ${formatPct(entry.successRate)}`).join(' | ')
}

function formatDistribution(earliest) {
  const buckets = new Map()
  for (const entry of earliest.earliestAgeDistribution) {
    const lower = Math.floor(entry.age / 5) * 5
    const key = `${lower}–${lower + 4}岁`
    buckets.set(key, (buckets.get(key) ?? 0) + entry.count)
  }
  const parts = [...buckets.entries()]
    .sort(([left], [right]) => Number.parseInt(left, 10) - Number.parseInt(right, 10))
    .map(([label, count]) => `${label} ${formatPct(count / earliest.scan.paths)}`)
  if (earliest.infeasible.count > 0) {
    parts.push(`无法退休 ${formatPct(earliest.infeasible.share)}`)
  }
  return parts.join(' | ') || '—'
}

function formatPct(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }
  return `${(value * 100).toFixed(1)}%`
}

function formatMoney(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }
  const abs = Math.abs(value)
  if (abs >= 10_000) {
    return `${(value / 10_000).toFixed(1)}万`
  }
  return `${Math.round(value).toLocaleString('en-US')}元`
}

function formatAge(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }
  return `${Number.isInteger(value) ? value : value.toFixed(1)} 岁`
}

function formatYears(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }
  return `${value.toFixed(1)} 年`
}

/* -------------------------------------------------------------------------- */
/* 工具                                                                         */
/* -------------------------------------------------------------------------- */

function logProgress(options, message) {
  if (!options.quiet) {
    process.stderr.write(`[retire-sim] ${message}\n`)
  }
}

function toCliSimError(error) {
  if (error instanceof SimInputError) {
    return new CliError(`输入校验失败：${error.field}：${error.message}`, 2, {
      code: error.code,
      field: error.field,
    })
  }
  if (error instanceof CliError) {
    return error
  }
  return new CliError(`运行失败：${error?.message ?? String(error)}`, 1)
}

function round(value, digits) {
  if (!Number.isFinite(value)) {
    return value
  }
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}


function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(',')}]`
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function relativeToRoot(filePath) {
  const relative = path.relative(ROOT_DIR, filePath)
  return relative.startsWith('..') ? filePath : relative
}

function printHelp() {
  const lines = [
    '退休人生模拟器 CLI',
    '',
    '用法：',
    '  pnpm retire-sim --preset base',
    '  pnpm retire-sim --preset optimistic --paths 10000 --seed 20261208',
    '  node scripts/simulate.mjs --input scenarios/base.json --format json',
    '  node scripts/simulate.mjs --all --format json --out outputs/golden-results.json',
    '',
    '参数：',
    '  --preset <conservative|base|optimistic>  内置 golden 场景（也可用 保守/基准/乐观），默认 base',
    '  --input <file>                           自定义场景 JSON（SimInput，或 { input, seed?, paths? }）',
    '  --all                                    依次运行三个内置场景',
    '  --paths <n>                              MC 路径数，默认场景配置（10000）',
    '  --seed <n>                               MC 种子，默认场景配置（20261208）',
    '  --target-success-rate <0-1>              目标成功率，默认输入值（0.85）',
    '  --tier <home|nearby|travel>              主结果使用的退休预算档，默认 home',
    '  --format <table|json|both>               输出格式，默认 table；json 时 stdout 只有 JSON',
    '  --out <file>                             将结果 JSON 写入文件（目录自动创建）',
    '  --scan-paths <n>                         最早退休年龄扫描路径数，默认 min(paths, 2000)',
    '  --scan-from <age> --scan-to <age>        扫描年龄范围，默认 currentAge ~ min(endAge-1, planRetireAge+20)',
    '  --scan-step <n>                          扫描步长，默认 1 岁',
    '  --no-scan                                关闭最早退休年龄扫描（更快）',
    '  --no-tiers                               只跑当前预算档（更快）',
    '  --no-timestamp                           不写 generatedAt（便于输出逐字节 diff）',
    '  --quiet                                  不打印进度（只影响 stderr）',
    '  --list-presets                           列出内置场景',
    '  --help                                   显示本帮助',
    '',
    '默认值：',
    `  seed = ${DEFAULT_MONTE_CARLO.seed}，paths = ${DEFAULT_MONTE_CARLO.paths.toLocaleString('en-US')}，` +
      `扫描路径 = ${DEFAULT_SCAN_PATHS.toLocaleString('en-US')}（均可覆盖）`,
    '  场景文件：scenarios/conservative.json / scenarios/base.json / scenarios/optimistic.json',
    '',
    '复现性：同 seed + 同输入 + 同实现 → 除 generatedAt 外输出一致；',
    '  可用 --no-timestamp 做逐字节比对，并核对 result.pathFingerprint / scanFingerprint。',
    '',
    '费率口径：输入 returns 视为名义年化费前，feeRate 按月计提；',
    '  若引用基金页面展示的计提后年化，请将 feeRate 设为 0，禁止二次扣费。',
    '',
    `免责声明：${DISCLAIMER}`,
  ]
  process.stdout.write(`${lines.join('\n')}\n`)
}

function listPresets() {
  const lines = ['内置 golden 场景：']
  for (const id of PRESET_IDS) {
    const preset = createPreset(id)
    lines.push(
      `  ${id.padEnd(13)} ${preset.label}  计划退休 ${preset.planRetireAge} 岁  ` +
        `seed ${preset.mc.seed} / paths ${preset.mc.paths}`,
    )
  }
  lines.push(`  文件：${relativeToRoot(SCENARIO_DIR)}/*.json`)
  process.stdout.write(`${lines.join('\n')}\n`)
}

/* -------------------------------------------------------------------------- */
/* main                                                                         */
/* -------------------------------------------------------------------------- */

async function main() {
  const options = parseArgs(process.argv.slice(2))

  if (options.help) {
    printHelp()
    return
  }
  if (options.listPresets) {
    listPresets()
    return
  }

  const presetIds = options.all ? [...PRESET_IDS] : [options.preset ?? DEFAULT_PRESET]
  const runs = []

  for (const presetId of presetIds) {
    const loaded = options.inputFile
      ? await loadInputFile(options.inputFile)
      : await loadPreset(presetId)

    const run = runScenario({
      input: loaded.input,
      seed: loaded.seed,
      paths: loaded.paths,
      spendTier: options.spendTier,
      options,
    })
    run.scenario = loaded.scenario
    const payload = buildScenarioPayload(run, loaded.scenario, run.meta.generatedAt)
    runs.push(payload)
    if (options.format !== 'json') {
      printSummary(payload)
    }
  }

  const generatedAt = options.timestamp ? new Date().toISOString() : null
  let output
  if (presetIds.length === 1) {
    const run = runs[0]
    output = {
      schemaVersion: run.schemaVersion,
      generatedAt,
      scenario: run.scenario,
      config: run.config,
      assumptions: run.assumptions,
      result: run.result,
      meta: { ...run.meta, generatedAt },
      disclaimer: DISCLAIMER,
    }
  } else {
    output = buildAllPayload(
      runs.map((run) => ({
        scenario: run.scenario,
        config: run.config,
        assumptions: run.assumptions,
        result: run.result,
        meta: { ...run.meta, generatedAt },
      })),
      generatedAt,
    )
  }

  if (options.outFile) {
    const outPath = path.resolve(process.cwd(), options.outFile)
    await mkdir(path.dirname(outPath), { recursive: true })
    await writeFile(outPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8')
    logProgress(options, `结果 JSON 已写入 ${outPath}`)
  }

  if (options.format === 'json') {
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`)
  } else if (options.format === 'both') {
    process.stdout.write('\n--- JSON ---\n')
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`)
  }
}

main().catch((error) => {
  const cliError = toCliSimError(error)
  process.stderr.write(`retire-sim: ${cliError.message}\n`)
  if (cliError.extra?.field) {
    process.stderr.write(`  field: ${cliError.extra.field}\n`)
  }
  if (cliError.extra?.code) {
    process.stderr.write(`  code: ${cliError.extra.code}\n`)
  }
  process.exitCode = cliError.exitCode
})
