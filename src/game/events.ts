import type { GameEventDef } from './types'

/**
 * 退休生活中的随机事件。所有金额都是游戏层的一次性收支；
 * 常规月度现金流仍由 src/sim 引擎结算，不在这里复制公式。
 */
export const GAME_EVENTS: readonly GameEventDef[] = [
  {
    id: 'friend-invite',
    title: '老友邀约',
    body: '老同事打来电话：“周末聚一聚？好久没见了。”',
    choices: [
      {
        id: 'join',
        label: '去聚餐',
        detail: '花 300 元，心情 +12，健康 +1',
        cost: 300,
        effects: { mood: 12, health: 1 },
        log: '和老友吃了一顿热闹的饭，聊起年轻时的糗事。',
        tone: 'good',
      },
      {
        id: 'skip',
        label: '婉拒',
        detail: '省下钱，心情 -5',
        effects: { mood: -5 },
        log: '推掉了聚会，屋里安静得有点过分。',
        tone: 'bad',
      },
    ],
  },
  {
    id: 'grandchild-visit',
    title: '孙辈来访',
    body: '小孙子背着小书包跑来：“爷爷奶奶，我来啦！”',
    choices: [
      {
        id: 'red-packet',
        label: '包个红包',
        detail: '花 1000 元，心情 +15',
        cost: 1_000,
        effects: { mood: 15 },
        log: '给孙辈包了个红包，看他笑得眼睛弯弯的。',
        tone: 'good',
      },
      {
        id: 'play',
        label: '陪玩一天',
        detail: '心情 +8，健康 +2，消耗 1 天',
        effects: { mood: 8, health: 2, days: 1 },
        log: '陪孙辈在公园疯玩了一天，累并快乐着。',
        tone: 'good',
      },
    ],
  },
  {
    id: 'market-crash',
    title: '市场大跌',
    body: '新闻里全是绿色，账户一天缩水不少。要怎么办？',
    choices: [
      {
        id: 'cut',
        label: '止损离场',
        detail: '资产 -6%，心情 -4',
        effects: { assetsPercent: -0.06, mood: -4 },
        log: '忍痛减仓，躲开了后续的下跌，但心里仍不是滋味。',
        tone: 'bad',
      },
      {
        id: 'hold',
        label: '硬扛不动',
        detail: '资产 -12%，心情 -8，健康 -1',
        effects: { assetsPercent: -0.12, mood: -8, health: -1 },
        log: '选择死扛，账面缩水更多，晚上没睡好。',
        tone: 'bad',
      },
    ],
  },
  {
    id: 'fall-sick',
    title: '突然不舒服',
    body: '半夜心口发闷，出了一身冷汗。要去医院吗？',
    choices: [
      {
        id: 'hospital',
        label: '马上去医院',
        detail: '花 3000 元，健康 +12',
        cost: 3_000,
        effects: { health: 12, mood: -2 },
        log: '及时去了医院，医生说幸好来得早。',
        tone: 'good',
      },
      {
        id: 'endure',
        label: '先扛一扛',
        detail: '健康 -14，心情 -6',
        effects: { health: -14, mood: -6 },
        log: '硬扛到天亮，身体明显虚了一截。',
        tone: 'bad',
      },
    ],
  },
  {
    id: 'travel-chance',
    title: '旅行机会',
    body: '旅行社推出淡季线路，老伙伴们都在报名。',
    choices: [
      {
        id: 'go',
        label: '报名出发',
        detail: '花 6000 元，心情 +20，健康 +2',
        cost: 6_000,
        effects: { mood: 20, health: 2, days: 2 },
        log: '说走就走，看了山和海，照片存了满满一相册。',
        tone: 'good',
      },
      {
        id: 'stay',
        label: '这次算了',
        detail: '心情 -6',
        effects: { mood: -6 },
        log: '把宣传单折好放进抽屉，想着下次一定去。',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'health-pitch',
    title: '保健品推销',
    body: '小区门口有人热情推荐“包治百病”的保健品。',
    choices: [
      {
        id: 'buy',
        label: '买两盒试试',
        detail: '花 2000 元，心情 +2，健康 -2',
        cost: 2_000,
        effects: { mood: 2, health: -2 },
        log: '买了保健品，吃完没什么感觉，倒是心疼钱。',
        tone: 'bad',
      },
      {
        id: 'refuse',
        label: '礼貌拒绝',
        detail: '心情 +2',
        effects: { mood: 2 },
        log: '摆摆手走开，决定把钱花在真饭菜上。',
        tone: 'good',
      },
    ],
  },
  {
    id: 'checkup',
    title: '社区体检',
    body: '社区组织免费筛查，只需要付一点材料费。',
    choices: [
      {
        id: 'go',
        label: '去做检查',
        detail: '花 800 元，健康 +8',
        cost: 800,
        effects: { health: 8 },
        log: '体检发现一个小问题，早处理早安心。',
        tone: 'good',
      },
      {
        id: 'skip',
        label: '不去了',
        detail: '健康 -5',
        effects: { health: -5 },
        log: '嫌麻烦没去，后来偶尔会有点后悔。',
        tone: 'bad',
      },
    ],
  },
]

export function eventById(id: string): GameEventDef | null {
  return GAME_EVENTS.find((event) => event.id === id) ?? null
}
