import{f as e,l as t,n,u as r}from"./simulate-DMFz5Em7.js";var i=[`conservative`,`base`,`optimistic`],a={conservative:{id:`conservative`,label:`保守`,currentAge:35,planRetireAge:60,endAge:95,monthlyIncome:2e4,monthlySaving:5e3,monthlySpendNow:15e3,monthlySpendRetireBase:1e4,assets:{cash:25e4,bond:4e5,equity:15e4},returns:{cash:{mean:.015,vol:.003},bond:{mean:.025,vol:.035},equity:{mean:.045,vol:.14}},inflation:.03,feeRate:.009,pension:{monthly:3e3,startAge:60,indexation:.8},events:[{age:50,amount:-3e5,label:`子女教育`,kind:`children`},{age:58,amount:-25e4,label:`父母照护`,kind:`parents`},{age:62,amount:-1e5,label:`退休启动金`,kind:`other`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85},base:{id:`base`,label:`基准`,currentAge:35,planRetireAge:55,endAge:95,monthlyIncome:3e4,monthlySaving:1e4,monthlySpendNow:2e4,monthlySpendRetireBase:13e3,assets:{cash:2e5,bond:55e4,equity:75e4},returns:{cash:{mean:.02,vol:.005},bond:{mean:.035,vol:.04},equity:{mean:.065,vol:.16}},inflation:.025,feeRate:.006,pension:{monthly:4500,startAge:60,indexation:1},events:[{age:45,amount:-3e5,label:`子女教育`,kind:`children`},{age:54,amount:-15e4,label:`换车`,kind:`house`},{age:60,amount:-2e5,label:`旅居启动`,kind:`travel`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85},optimistic:{id:`optimistic`,label:`乐观`,currentAge:35,planRetireAge:50,endAge:95,monthlyIncome:45e3,monthlySaving:18e3,monthlySpendNow:27e3,monthlySpendRetireBase:18e3,assets:{cash:3e5,bond:8e5,equity:15e5},returns:{cash:{mean:.025,vol:.005},bond:{mean:.045,vol:.05},equity:{mean:.085,vol:.18}},inflation:.02,feeRate:.004,pension:{monthly:6e3,startAge:60,indexation:1},events:[{age:42,amount:-4e5,label:`子女教育`,kind:`children`},{age:55,amount:-25e4,label:`换车`,kind:`house`},{age:62,amount:-5e5,label:`全球旅居`,kind:`travel`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85}};function o(t){let n=a[t];if(!n)throw new e(`preset`,`未知的预设场景：${String(t)}`);return JSON.parse(JSON.stringify(n))}var s=`教育性模拟，不构成投资建议。不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器。`,c=`教育性模拟，不构成投资建议`,l=1e4;function u(e,t=1){return e==null||!Number.isFinite(e)?`—`:Math.abs(e)>=l?`${(e/l).toFixed(t)} 万`:`${Math.round(e).toLocaleString(`zh-CN`)} 元`}function d(e,t=1){return e==null||!Number.isFinite(e)?`—`:`${(e*100).toFixed(t)}%`}function f(e){return e==null||!Number.isFinite(e)?`—`:`${Number.isInteger(e)?e:e.toFixed(1)} 岁`}function p(e){return e==null||!Number.isFinite(e)?`—`:`${e.toFixed(1)} 年`}function m(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}${t(e.getMonth()+1)}${t(e.getDate())}-${t(e.getHours())}${t(e.getMinutes())}`}function h(e){return e.toLocaleString(`zh-CN`,{year:`numeric`,month:`2-digit`,day:`2-digit`,hour:`2-digit`,minute:`2-digit`})}function g(e){return e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#39;`)}function _(e,t,n){return Math.min(n,Math.max(t,e))}var v={width:860,height:320,left:76,right:18,top:34,bottom:40},y={width:860,height:300,left:56,right:18,top:28,bottom:38},b={width:860,height:200,left:56,right:18,top:24,bottom:38},x={width:860,height:300,left:76,right:18,top:34,bottom:40};function S(e,t,n){if(e.length===0)return ce(`暂无资产曲线数据`);let r=v,i=e[0]?.age??t.currentAge,a=e[e.length-1]?.age??t.endAge??95,o=e.flatMap(e=>[e.p10,e.p50,e.p90]),s=Math.min(0,...o),c=Math.max(1,...o),l=(c-s)*.08||1,u={xMin:i,xMax:Math.max(i+1,a),yMin:s-l,yMax:c+l},d=e=>r.left+(e-u.xMin)/(u.xMax-u.xMin)*(r.width-r.left-r.right),f=e=>r.height-r.bottom-(e-u.yMin)/(u.yMax-u.yMin)*(r.height-r.top-r.bottom),p=e.map(e=>`${d(e.age).toFixed(1)},${f(e.p90).toFixed(1)}`),m=[...e].reverse().map(e=>`${d(e.age).toFixed(1)},${f(e.p10).toFixed(1)}`),h=`M ${p.join(` L `)} L ${m.join(` L `)} Z`,g=e.map((e,t)=>`${t===0?`M`:`L`} ${d(e.age).toFixed(1)} ${f(e.p50).toFixed(1)}`).join(` `),_=ae(u.yMin,u.yMax,5),y=oe(u.xMin,u.xMax),b=f(0),x=[],S=t.planRetireAge;x.push(re(d(S),`退休`,`#ea580c`,r)),x.push(ne(d(t.pension.startAge),`养老金`,`#059669`,r));let C=[...new Set((t.events??[]).map(e=>e.age))];for(let e of C)e>=u.xMin&&e<=u.xMax&&x.push(`<line x1="${d(e).toFixed(1)}" y1="${r.top}" x2="${d(e).toFixed(1)}" y2="${r.height-r.bottom}" stroke="#7c3aed" stroke-width="1" stroke-dasharray="2 4" opacity="0.45" />`);return`<svg class="chart" viewBox="0 0 ${r.width} ${r.height}" role="img" aria-label="资产 P10/P50/P90 曲线">
    <defs>
      <linearGradient id="fan-band" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.05" />
      </linearGradient>
      <linearGradient id="fan-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0f766e" />
        <stop offset="55%" stop-color="#0d9488" />
        <stop offset="100%" stop-color="#1d4ed8" />
      </linearGradient>
    </defs>
    <rect width="${r.width}" height="${r.height}" fill="transparent" />
    ${ie(r,_.map(e=>({value:e,y:f(e)})))}
    ${_.map(e=>`<text x="${r.left-10}" y="${f(e)+4}" text-anchor="end" class="axis-label">${se(e)}</text>`).join(``)}
    ${y.map(e=>`<text x="${d(e)}" y="${r.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${r.left}" y1="${b}" x2="${r.width-r.right}" y2="${b}" stroke="#94a3b8" stroke-width="1" />
    <path d="${h}" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.35" stroke-width="0.6" />
    <path d="${g}" fill="none" stroke="url(#fan-line)" stroke-width="3" stroke-linejoin="round" />
    ${x.join(``)}
    <g class="legend">
      <rect x="${r.width-250}" y="8" width="14" height="14" rx="3" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.6" />
      <text x="${r.width-230}" y="20" class="axis-label">P10–P90</text>
      <line x1="${r.width-160}" y1="15" x2="${r.width-138}" y2="15" stroke="url(#fan-line)" stroke-width="3" />
      <text x="${r.width-132}" y="20" class="axis-label">P50</text>
    </g>
    <text x="${r.left}" y="20" class="chart-caption">资产曲线（${n?`名义值`:`今日购买力`}）</text>
  </svg>`}function C(e){let t=y,n=e.successByAge;if(n.length===0)return ce(`暂无成功率-年龄数据`);let r=n[0]?.age??0,i=n[n.length-1]?.age??1,a=e=>t.left+(e-r)/Math.max(1,i-r)*(t.width-t.left-t.right),o=e=>t.height-t.bottom-e*(t.height-t.top-t.bottom),s=n.map((e,t)=>`${t===0?`M`:`L`} ${a(e.age).toFixed(1)} ${o(e.successRate).toFixed(1)}`).join(` `),c=`${s} L ${a(i).toFixed(1)} ${(t.height-t.bottom).toFixed(1)} L ${a(r).toFixed(1)} ${(t.height-t.bottom).toFixed(1)} Z`,l=e.targetAge,u=l===null?``:`<circle cx="${a(l).toFixed(1)}" cy="${o(e.targetSuccessRate).toFixed(1)}" r="5" fill="#ea580c" stroke="#fff" stroke-width="2" />
         <text x="${a(l).toFixed(1)}" y="${(o(e.targetSuccessRate)-10).toFixed(1)}" text-anchor="middle" class="chart-note">${l} 岁达标</text>`;return`<svg class="chart" viewBox="0 0 ${t.width} ${t.height}" role="img" aria-label="成功率-年龄曲线">
    <defs>
      <linearGradient id="success-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#14b8a6" stop-opacity="0.28" />
        <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.02" />
      </linearGradient>
      <linearGradient id="success-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#0f766e" />
        <stop offset="100%" stop-color="#0ea5e9" />
      </linearGradient>
    </defs>
    ${[0,.25,.5,.75,1].map(e=>`<line x1="${t.left}" y1="${o(e)}" x2="${t.width-t.right}" y2="${o(e)}" stroke="#e2e8f0" stroke-width="1" />
           <text x="${t.left-8}" y="${o(e)+4}" text-anchor="end" class="axis-label">${Math.round(e*100)}%</text>`).join(``)}
    ${oe(r,i).map(e=>`<text x="${a(e)}" y="${t.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${t.left}" y1="${o(.7)}" x2="${t.width-t.right}" y2="${o(.7)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${t.left}" y1="${o(.95)}" x2="${t.width-t.right}" y2="${o(.95)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${t.left}" y1="${o(e.targetSuccessRate)}" x2="${t.width-t.right}" y2="${o(e.targetSuccessRate)}" stroke="#ea580c" stroke-width="1.5" stroke-dasharray="6 4" />
    <text x="${t.width-t.right-2}" y="${o(e.targetSuccessRate)-6}" text-anchor="end" class="chart-note">目标 ${d(e.targetSuccessRate)}</text>
    <path d="${c}" fill="url(#success-area)" stroke="none" />
    <path d="${s}" fill="none" stroke="url(#success-line)" stroke-width="3" stroke-linejoin="round" />
    ${u}
    <text x="${t.left}" y="18" class="chart-caption">成功率-年龄曲线（扫描 ${e.scan.paths.toLocaleString(`zh-CN`)} 条路径）</text>
  </svg>`}function ee(e){let t=b,n=new Map;for(let t of e.earliestAgeDistribution){let e=Math.floor(t.age/5)*5;n.set(e,(n.get(e)??0)+t.count)}let r=[...n.keys()].sort((e,t)=>e-t),i=e.scan.paths,a=Math.max(e.infeasible.share,...r.map(e=>(n.get(e)??0)/i),.01),o=(t.width-t.left-t.right)/Math.max(1,r.length+ +(e.infeasible.count>0)),s=[];if(r.forEach((e,r)=>{let c=(n.get(e)??0)/i,l=c/a*(t.height-t.top-t.bottom),u=t.left+r*o+o*.12,f=t.height-t.bottom-l;s.push(`<rect x="${u.toFixed(1)}" y="${f.toFixed(1)}" width="${(o*.76).toFixed(1)}" height="${Math.max(1,l).toFixed(1)}" rx="4" fill="url(#bar-teal)" />`,`<text x="${(u+o*.38).toFixed(1)}" y="${(f-5).toFixed(1)}" text-anchor="middle" class="chart-note">${d(c,1)}</text>`,`<text x="${(u+o*.38).toFixed(1)}" y="${t.height-14}" text-anchor="middle" class="axis-label">${e}–${e+4}</text>`)}),e.infeasible.count>0){let n=r.length,i=e.infeasible.share,c=i/a*(t.height-t.top-t.bottom),l=t.left+n*o+o*.12;s.push(`<rect x="${l.toFixed(1)}" y="${(t.height-t.bottom-c).toFixed(1)}" width="${(o*.76).toFixed(1)}" height="${Math.max(1,c).toFixed(1)}" rx="4" fill="#ef4444" />`,`<text x="${(l+o*.38).toFixed(1)}" y="${(t.height-t.bottom-c-5).toFixed(1)}" text-anchor="middle" class="chart-note">${d(i,1)}</text>`,`<text x="${(l+o*.38).toFixed(1)}" y="${t.height-14}" text-anchor="middle" class="axis-label">无法退休</text>`)}return`<svg class="chart chart--short" viewBox="0 0 ${t.width} ${t.height}" role="img" aria-label="最早退休年龄分布">
    <defs>
      <linearGradient id="bar-teal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2dd4bf" />
        <stop offset="100%" stop-color="#0d9488" />
      </linearGradient>
      <linearGradient id="bar-red" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f87171" />
        <stop offset="100%" stop-color="#dc2626" />
      </linearGradient>
    </defs>
    <text x="${t.left}" y="16" class="chart-caption">逐路径最早可行退休年龄分布（每 5 岁一档）</text>
    <line x1="${t.left}" y1="${t.height-t.bottom}" x2="${t.width-t.right}" y2="${t.height-t.bottom}" stroke="#cbd5e1" />
    ${s.join(``)}
  </svg>`}function te(e,t,n){let r=x,i=e.flatMap(e=>e.points.map(e=>e.p50));if(i.length===0)return ce(`暂无对比曲线`);let a=Math.min(0,...i),o=Math.max(1,...i),s=(o-a)*.08||1,c=e=>r.left+(e-t)/Math.max(1,n-t)*(r.width-r.left-r.right),l=e=>r.height-r.bottom-(e-(a-s))/(o+s-(a-s))*(r.height-r.top-r.bottom),u=ae(a-s,o+s,5),d=e.map(e=>`<path d="${e.points.map((e,t)=>`${t===0?`M`:`L`} ${c(e.age).toFixed(1)} ${l(e.p50).toFixed(1)}`).join(` `)}" fill="none" stroke="${e.color}" stroke-width="2.5" stroke-linejoin="round" />`).join(``);return`<svg class="chart" viewBox="0 0 ${r.width} ${r.height}" role="img" aria-label="情景资产中位数对比">
    ${u.map(e=>`<line x1="${r.left}" y1="${l(e)}" x2="${r.width-r.right}" y2="${l(e)}" stroke="#e2e8f0" />
           <text x="${r.left-8}" y="${l(e)+4}" text-anchor="end" class="axis-label">${se(e)}</text>`).join(``)}
    ${oe(t,n).map(e=>`<text x="${c(e)}" y="${r.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${r.left}" y1="${l(0)}" x2="${r.width-r.right}" y2="${l(0)}" stroke="#94a3b8" />
    ${d}
    <g class="legend">
      ${e.map((e,t)=>{let n=t*108;return`<line x1="${r.left+n}" y1="16" x2="${r.left+n+20}" y2="16" stroke="${e.color}" stroke-width="3" />
            <text x="${r.left+n+26}" y="20" class="axis-label">${g(e.label)}</text>`}).join(``)}
    </g>
  </svg>`}function ne(e,t,n,r){return`<line x1="${e.toFixed(1)}" y1="${r.top}" x2="${e.toFixed(1)}" y2="${r.height-r.bottom}" stroke="${n}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <text x="${(e+4).toFixed(1)}" y="${r.top+12}" fill="${n}" class="chart-note">${t}</text>`}function re(e,t,n,r){let i=t.length*12+16,a=Math.min(Math.max(e+6,r.left),r.width-r.right-i);return`<line x1="${e.toFixed(1)}" y1="${r.top}" x2="${e.toFixed(1)}" y2="${r.height-r.bottom}" stroke="${n}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <g transform="translate(${a.toFixed(1)}, ${(r.top+2).toFixed(1)})">
      <rect width="${i}" height="18" rx="9" fill="${n}" />
      <text x="${i/2}" y="12.5" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${t}</text>
    </g>`}function ie(e,t){return t.map(t=>`<line x1="${e.left}" y1="${t.y}" x2="${e.width-e.right}" y2="${t.y}" stroke="#e2e8f0" stroke-width="1" />`).join(``)}function ae(e,t,n){if(!Number.isFinite(e)||!Number.isFinite(t)||t<=e)return[0];let r=(t-e)/(n-1);return Array.from({length:n},(t,n)=>e+r*n)}function oe(e,t){let n=Math.max(1,t-e),r=n>40?10:n>20?5:2,i=[],a=Math.ceil(e/r)*r;for(let e=a;e<=t;e+=r)i.push(e);return i.length===0&&i.push(Math.round(e)),i}function se(e){let t=Math.abs(e);return t>=1e8?`${(e/1e8).toFixed(1)} 亿`:t>=1e4?`${(e/1e4).toFixed(0)} 万`:`${Math.round(e)}`}function ce(e){return`<div class="chart-empty">${g(e)}</div>`}var le={home:`宅家`,nearby:`周边`,travel:`旅居`};function ue(e,t,n,r){if(!n.main){e.innerHTML=`
      <div class="panel-heading">
        <div>
          <h2>模拟结果</h2>
          <p class="muted">主结果、预算档与最早退休年龄分布会分批出现，不必等全部算完。</p>
        </div>
      </div>
      ${pe(n)}
      <div class="skeleton-grid">
        ${Array.from({length:4},()=>`<div class="skeleton-card"></div>`).join(``)}
      </div>
      <div class="skeleton-chart"></div>
      <div class="skeleton-chart skeleton-chart--short"></div>
      <p class="inline-disclaimer">${c}。所有金额默认按今日购买力展示。</p>
    `;return}let i=n.main,a=r?i.terminalNominal:i.terminal,o=r?i.fanChartNominal:i.fanChart,l=n.scan,m=ge(t),h=m?.rows??null,_=fe(n.tiers),v=he(n.tiers,_);e.innerHTML=`
    <div class="panel-heading">
      <div>
        <h2>模拟结果</h2>
        <p class="muted">
          ${g(t.label??`自定义情景`)} · ${g(t.id??`custom`)} ·
          计划 ${t.planRetireAge} 岁退休 · 模拟至 ${t.endAge??95} 岁
        </p>
      </div>
      <div class="result-meta">
        <span class="badge">seed ${i.seed}</span>
        <span class="badge">${i.paths.toLocaleString(`zh-CN`)} 路径</span>
        <span class="badge">engine ${g(i.meta.engineVersion)}</span>
      </div>
    </div>
    ${pe(n)}
    <div class="kpi-grid">
      ${me(`最早退休年龄 P50`,l?f(l.percentiles.p50):`扫描中…`,l?`可行路径 ${d(l.feasibleShare)}`:`后台扫描中`)}
      ${me(`计划年龄成功率`,d(i.successRate),`${i.successCount.toLocaleString(`zh-CN`)} / ${i.paths.toLocaleString(`zh-CN`)} 条路径${i.successAtTarget?` · 达标`:` · 未达标`}`)}
      ${me(`${i.meta.endAge} 岁终值 P50`,u(a.p50),`P10 ${u(a.p10)} / P90 ${u(a.p90)}`)}
      ${me(`自由活动年数 P50`,p(i.health.freeYears.p50),`需照护路径 ${d(i.health.careShare)}`)}
    </div>

    <section class="result-section">
      <div class="section-heading">
        <h3>最早退休年龄分布</h3>
        <span class="muted small">目标成功率 ${l?d(l.targetSuccessRate):`—`} · 分位数只在可行路径内计算</span>
      </div>
      ${l?`<div class="stat-strip">
              <span>最早达标年龄 <strong>${l.targetAge===null?`扫描范围内未达标`:f(l.targetAge)}</strong></span>
              <span>逐路径 P10/P50/P90 <strong>${f(l.percentiles.p10)} / ${f(l.percentiles.p50)} / ${f(l.percentiles.p90)}</strong></span>
              <span>无法退休 <strong>${l.infeasible.count===0?`0 条`:`${l.infeasible.count} 条（${d(l.infeasible.share)}）`}</strong></span>
              <span>扫描范围 <strong>${l.scan.from}–${l.scan.to} 岁 / ${l.scan.paths.toLocaleString(`zh-CN`)} 路径</strong></span>
            </div>
            ${C(l)}
            ${ee(l)}`:ye(`最早退休年龄扫描进行中…`)}
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>资产曲线</h3>
        <span class="muted small">P10 = 悲观情形，P50 = 中位情形，P90 = 乐观情形</span>
      </div>
      ${S(o,t,r)}
      <div class="mini-stats">
        <span>${i.meta.endAge} 岁终值：P10 <strong>${u(a.p10)}</strong></span>
        <span>P50 <strong>${u(a.p50)}</strong></span>
        <span>P90 <strong>${u(a.p90)}</strong></span>
        <span>失败路径耗尽中位年龄 <strong>${f(i.depletion.p50)}</strong></span>
      </div>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>退休生活预算档</h3>
        <span class="muted small">三档分别独立模拟；当前可达最高档：${_?le[_]:`无`}</span>
      </div>
      <div class="tier-grid">${v}</div>
    </section>

    <section class="result-section health-card">
      <div class="section-heading">
        <h3>健康与自由年数</h3>
        <span class="muted small">健康流与财务流独立抽样</span>
      </div>
      <div class="health-grid">
        <div><span class="health-label">自由活动年数</span><strong>${p(i.health.freeYears.p50)}</strong><small>P10 ${p(i.health.freeYears.p10)} / P90 ${p(i.health.freeYears.p90)}</small></div>
        <div><span class="health-label">需照护年数（含 0）</span><strong>${p(i.health.careYears.p50)}</strong><small>P10 ${p(i.health.careYears.p10)} / P90 ${p(i.health.careYears.p90)}</small></div>
        <div><span class="health-label">仅需照护路径 P50</span><strong>${p(i.health.careYearsIfNeeded?.p50)}</strong><small>需照护路径占比 ${d(i.health.careShare)}</small></div>
        <div><span class="health-label">健康寿命终点 P50</span><strong>${f(i.health.healthyLifeEnd.p50)}</strong><small>退休后约第 ${p(i.health.freeYears.p50)} 开始受健康限制</small></div>
      </div>
      <p class="muted small">照护成本按医疗通胀 ${d(i.health.medicalInflation)} 放大，已进入资产曲线；不是额外提示项。</p>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>逐年表</h3>
        <span class="muted small">波动率置零的确定性财务路径，不注入健康/照护抽样；不是蒙特卡洛中位数路径，缺口行标红</span>
      </div>
      ${h?_e(h,t,r):`<p class="muted">当前参数无法生成逐年表。</p>`}
    </section>

    ${ve(m?.warnings??[])}
    <p class="inline-disclaimer">${s}</p>
  `}function de(e,t){let n=e.main;if(!n)return{earliest:`—`,success:`—`,terminal:`—`,freeYears:`—`,ready:!1};let r=t?n.terminalNominal:n.terminal;return{earliest:e.scan?f(e.scan.percentiles.p50):`扫描中…`,success:d(n.successRate),terminal:u(r.p50),freeYears:p(n.health.freeYears.p50),ready:!0}}function fe(e){return e?[...e].filter(e=>e.successAtTarget).sort((e,t)=>t.factor-e.factor)[0]?.tier??null:null}function pe(e){return e.status===`error`?`<div class="status-banner status-banner--error">${g(e.error??`运行失败`)}</div>`:e.status===`running`||e.status===`partial`?`<div class="status-banner">${e.status===`running`?`<span class="spinner" aria-hidden="true"></span>`:`<span class="status-dot" aria-hidden="true"></span>`}<span>${g(e.message)}</span></div>`:``}function me(e,t,n){return`<article class="kpi-card">
    <span class="kpi-label">${e}</span>
    <strong class="kpi-value">${t}</strong>
    <span class="kpi-detail">${n}</span>
  </article>`}function he(e,t){return e?e.map(e=>`<article class="tier-card${e.tier===t?` is-achievable`:``}${e.tier===`home`?` is-current`:``}">
        <div class="tier-head">
          <span class="tier-name">${e.label}</span>
          <span class="tier-factor">×${e.factor.toFixed(1)}</span>
        </div>
        <strong class="tier-monthly">${u(e.monthlySpendReal,0)} / 月</strong>
        <div class="progress"><span style="width:${Math.max(0,Math.min(100,e.successRate*100)).toFixed(1)}%"></span></div>
        <div class="tier-foot">
          <span>成功率 <strong>${d(e.successRate)}</strong></span>
          <span class="${e.successAtTarget?`ok-text`:`warn-text`}">${e.successAtTarget?`达标`:`未达标`}</span>
        </div>
        ${e.tier===`home`?`<span class="tier-note">计划年龄主结果使用此档</span>`:``}
        ${e.tier===t?`<span class="tier-note tier-note--ok">当前可达最高档</span>`:``}
      </article>`).join(``):Array.from({length:3},()=>`<div class="tier-card skeleton-card skeleton-card--tall"></div>`).join(``)}function ge(e){try{return n(e,{retireAge:e.planRetireAge,spendTier:`home`})}catch{return null}}function _e(e,t,n){let r=[`年龄`,`年初资产`,`工资`,`养老金`,`生活支出`,`照护`,`大事件`,`投资收益`,`费用`,`年末资产`,`状态`],i=e.map(e=>{let r=(e,t)=>n?e:t,i=r(e.startAssets,e.realStartAssets),a=r(e.income,e.realIncome),o=r(e.pension,e.realPension),s=r(e.spend,e.realSpend),c=r(e.careCost,e.realCareCost),l=r(e.events,e.realEvents),d=r(e.investmentReturn,e.realInvestmentReturn),f=r(e.fees,e.realFees),p=r(e.endAssets,e.realEndAssets),m=e.depleted?`已耗尽`:e.shortfall?`缺口`:e.age>=t.planRetireAge?`退休`:`工作`;return`<tr${e.shortfall||e.depleted?` class="row-shortfall"`:``}>
        <th scope="row">${e.age}</th>
        <td>${u(i)}</td>
        <td>${u(a)}</td>
        <td>${u(o)}</td>
        <td>${u(s)}</td>
        <td>${u(c)}</td>
        <td>${u(l)}</td>
        <td>${u(d)}</td>
        <td>${u(f)}</td>
        <td>${u(p)}</td>
        <td><span class="status-tag ${e.shortfall||e.depleted?`status-tag--bad`:``}">${m}</span></td>
      </tr>`}).join(``);return`<div class="table-scroll">
    <table class="yearly-table">
      <thead><tr>${r.map(e=>`<th scope="col">${e}</th>`).join(``)}</tr></thead>
      <tbody>${i}</tbody>
    </table>
  </div>
  <p class="muted small">单位：${n?`名义值`:`今日购买力`}。实际值由引擎按当月通胀因子折算；照护列在本确定性路径中为 0，
  整体照护成本与概率见上方健康卡。缺口行表示该年任一月末资产 < 0。</p>`}function ve(e){return e.length===0?``:`<section class="result-section warning-list">
    <div class="section-heading">
      <h3>输入提示</h3>
      <span class="muted small">由引擎按当前输入生成</span>
    </div>
    <ul>${e.map(e=>`<li>${g(e)}</li>`).join(``)}</ul>
  </section>`}function ye(e){return`<div class="skeleton-block"><span class="spinner"></span><span>${g(e)}</span></div>`}var be={home:`宅家`,nearby:`周边`,travel:`旅居`};function xe(e,t,n,r,i){let a=n.bundles,o=a.length>=2?te(a.map((e,t)=>({label:e.label,color:[`#1d4ed8`,`#0f766e`,`#b45309`][t]??`#1d4ed8`,points:r?e.main.fanChartNominal:e.main.fanChart})),Math.min(...a.map(e=>e.main.meta.startAge)),Math.max(...a.map(e=>e.main.meta.endAge))):``;e.innerHTML=`
    <div class="panel-heading">
      <div>
        <h2>情景对比</h2>
        <p class="muted">并排比较至少 2 个方案。默认「保守 vs 基准」；也可以把当前自定义情景加入对比。对比为保持交互流畅使用较少路径，数值与主结果可能有抽样误差。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-compare-action="add">加入当前情景</button>
        <button type="button" class="btn btn-primary" data-compare-action="refresh" ${t.length<2?`disabled`:``}>刷新对比</button>
      </div>
    </div>
    <div class="compare-chips">
      ${t.map(e=>`<span class="compare-chip">${g(e.label)}
              <button type="button" class="icon-btn" title="移除" data-compare-remove="${g(e.key)}">✕</button>
            </span>`).join(``)}
      ${t.length>=3?`<span class="muted small">最多 3 个情景</span>`:``}
    </div>
    ${n.status===`running`?`<div class="status-banner"><span class="spinner"></span><span>${g(n.message)}</span></div>`:``}
    ${n.status===`error`?`<div class="status-banner status-banner--error">${g(n.error??`对比计算失败`)}</div>`:``}
    ${a.length<2?`<div class="compare-empty">
            <svg class="compare-art" viewBox="0 0 168 84" role="presentation" aria-hidden="true">
              <rect x="8" y="18" width="66" height="46" rx="8" fill="#ffffff" stroke="#d7e6e4" stroke-width="1.4" />
              <rect x="18" y="30" width="34" height="4" rx="2" fill="#cbd5e1" />
              <rect x="18" y="39" width="24" height="4" rx="2" fill="#e2e8f0" />
              <path d="M16 54l12-10 8 6 11-12" fill="none" stroke="#14b8a6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              <rect x="94" y="10" width="66" height="46" rx="8" fill="#ffffff" stroke="#d7e6e4" stroke-width="1.4" />
              <rect x="104" y="22" width="34" height="4" rx="2" fill="#cbd5e1" />
              <rect x="104" y="31" width="24" height="4" rx="2" fill="#e2e8f0" />
              <path d="M102 46l12-14 8 8 11-16" fill="none" stroke="#0ea5e9" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M76 36h16" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="3 3" />
              <circle cx="84" cy="36" r="2.2" fill="#94a3b8" />
            </svg>
            <p>选择至少 2 个情景后点击「刷新对比」。</p>
            <p class="muted small">对比会分别运行每个情景的蒙特卡洛与最早退休年龄扫描；结果只在本机计算。</p>
          </div>`:`<div class="chart-scroll">${o}</div>
           ${Se(a,r)}`}
    <p class="inline-disclaimer">${s}</p>
    <p class="muted small">${c}；对比差异只反映输入假设与抽样结果，不代表任何产品建议。</p>
  `,e.querySelectorAll(`[data-compare-action]`).forEach(e=>{e.addEventListener(`click`,()=>{e.dataset.compareAction===`refresh`?i.onRefresh():e.dataset.compareAction===`add`&&i.onAddCurrent()})}),e.querySelectorAll(`[data-compare-remove]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.compareRemove;t&&i.onRemove(t)})})}function Se(e,t){let n=[{label:`计划退休年龄`,value:e=>f(e.input.planRetireAge)},{label:`最早退休年龄 P50`,value:e=>`${f(e.scan.percentiles.p50)}（${d(e.scan.feasibleShare)} 可行）`},{label:`最早达标年龄`,value:e=>e.scan.targetAge===null?`未达标`:f(e.scan.targetAge)},{label:`计划年龄成功率`,value:e=>d(e.main.successRate),numeric:e=>e.main.successRate,higherIsBetter:!0},{label:`${e[0]?.main.meta.endAge??95} 岁终值 P10`,value:e=>u((t?e.main.terminalNominal:e.main.terminal).p10),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p10,higherIsBetter:!0},{label:`终值 P50`,value:e=>u((t?e.main.terminalNominal:e.main.terminal).p50),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p50,higherIsBetter:!0},{label:`终值 P90`,value:e=>u((t?e.main.terminalNominal:e.main.terminal).p90),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p90,higherIsBetter:!0},{label:`自由活动年数 P50`,value:e=>p(e.main.health.freeYears.p50),numeric:e=>e.main.health.freeYears.p50,higherIsBetter:!0},{label:`可达最高预算档`,value:e=>{let t=fe(e.tiers);return t?be[t]:`无`}},{label:`无法退休占比`,value:e=>d(e.scan.infeasible.share),numeric:e=>e.scan.infeasible.share,higherIsBetter:!1}];return`<div class="table-scroll compare-table-wrap">
    <table class="compare-table">
      <thead>
        <tr>
          <th scope="col">指标</th>
          ${e.map(e=>`<th scope="col">${g(e.label)}</th>`).join(``)}
        </tr>
      </thead>
      <tbody>
        ${n.map(t=>{let n=-1;if(t.numeric){let r=e.map(e=>t.numeric?.(e)??NaN),i=t.higherIsBetter?Math.max(...r):Math.min(...r);n=r.indexOf(i)}return`<tr>
              <th scope="row">${t.label}</th>
              ${e.map((e,r)=>`<td class="${r===n?`is-best`:``}">${t.value(e)}</td>`).join(``)}
            </tr>`}).join(``)}
      </tbody>
    </table>
  </div>
  <p class="muted small">绿色高亮表示该指标在当前对比中更优；仅用于并排阅读，不构成建议。</p>`}function Ce(e,t){let{input:n,main:r,tiers:i,scan:a,nominal:o}=e,c=o?r.terminalNominal:r.terminal;return{schema:`retire-sim.export.v1`,scenario:{id:n.id??`custom`,label:n.label??`自定义情景`},seed:r.seed,engineVersion:r.meta.engineVersion,generatedAt:t.toISOString(),disclaimer:s,inputs:n,assumptions:{currency:`CNY`,valueBasis:o?`nominal`:`real`,paths:r.paths,targetSuccessRate:r.targetSuccessRate,spendTier:r.spendTier,scanPaths:a.scan.paths,scanFingerprint:a.scanFingerprint,pathFingerprint:r.pathFingerprint,note:`收益率按名义年化费前输入；feeRate 按月计提。若输入的是已计提年化，请把 feeRate 设为 0。`},result:{successRate:r.successRate,successAtTarget:r.successAtTarget,earliestRetireAge:{targetAge:a.targetAge,percentiles:a.percentiles,infeasible:a.infeasible,feasibleShare:a.feasibleShare,distribution:a.earliestAgeDistribution,successByAge:a.successByAge},terminal:c,fanChart:o?r.fanChartNominal:r.fanChart,depletion:r.depletion,health:r.health,withdrawal:r.withdrawal,budgetTiers:i},meta:r.meta}}function we(e,t){return`retire-sim-${(e.id??`custom`).replaceAll(/[^a-zA-Z0-9_-]/g,`-`)}-${m(t)}`}function Te(e,t){je(new Blob([`${JSON.stringify(e,null,2)}\n`],{type:`application/json;charset=utf-8`}),t)}function Ee(e,t){e.toBlob(e=>{e&&je(e,t)},`image/png`)}function De(e,t,n){let r=1200;e.width=r,e.height=820;let i=e.getContext(`2d`);if(!i)return;let{input:a,main:o,tiers:c,scan:l,nominal:m}=t,g=m?o.terminalNominal:o.terminal;i.fillStyle=`#f8fafc`,i.fillRect(0,0,r,820);let _=i.createLinearGradient(0,0,r,180);_.addColorStop(0,`#0f766e`),_.addColorStop(1,`#115e59`),i.fillStyle=_,i.fillRect(0,0,r,150),i.fillStyle=`#ffffff`,i.font=`700 38px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`退休人生模拟器 · 结果卡片`,56,66),i.font=`400 20px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillStyle=`#d1fae5`,i.fillText(`${a.label??`自定义情景`} · 计划 ${a.planRetireAge} 岁退休 · 模拟至 ${a.endAge??95} 岁`,56,102),i.fillStyle=`#fecaca`,i.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`教育性模拟，不构成投资建议`,870,60),i.font=`400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillStyle=`#fee2e2`,i.fillText(`不接真实账户 · 不抓实时净值 · 不做自动交易`,870,88),[{label:`最早退休年龄 P50`,value:f(l.percentiles.p50),note:`可行路径 ${d(l.feasibleShare)}`},{label:`计划年龄成功率`,value:d(o.successRate),note:`${o.successCount.toLocaleString(`zh-CN`)} / ${o.paths.toLocaleString(`zh-CN`)} 路径`},{label:`${o.meta.endAge} 岁终值 P50`,value:u(g.p50,1),note:`P10 ${u(g.p10,1)}`},{label:`自由活动年数 P50`,value:p(o.health.freeYears.p50),note:`需照护路径 ${d(o.health.careShare)}`}].forEach((e,t)=>{let n=56+t*278;ke(i,n,188,254,112,16),i.fillStyle=`#ffffff`,i.fill(),i.strokeStyle=`#dbe4ee`,i.lineWidth=1,i.stroke(),i.fillStyle=`#64748b`,i.font=`400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.label,n+18,220),i.fillStyle=`#0f172a`,i.font=`700 31px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.value,n+18,260),i.fillStyle=`#64748b`,i.font=`400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.note,n+18,285)}),Oe(i,a,o,m,56,330,1088,270),i.fillStyle=`#0f172a`,i.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`退休生活预算档（计划年龄）`,56,646),c.forEach((e,t)=>{let n=56+t*300;ke(i,n,664,280,62,12),i.fillStyle=e.successAtTarget?`#ecfdf5`:`#f8fafc`,i.fill(),i.strokeStyle=e.successAtTarget?`#6ee7b7`:`#dbe4ee`,i.stroke(),i.fillStyle=`#334155`,i.font=`600 16px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`${e.label} · ${u(e.monthlySpendReal,0)}/月`,n+14,690),i.fillStyle=e.successAtTarget?`#047857`:`#64748b`,i.font=`400 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`成功率 ${d(e.successRate)} ${e.successAtTarget?`· 达标`:`· 未达标`}`,n+14,712)}),i.fillStyle=`#64748b`,i.font=`400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`生成时间 ${h(n)} · seed ${o.seed} · engine ${o.meta.engineVersion}`,56,762),i.fillStyle=`#b45309`,i.font=`600 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(s,56,790)}function Oe(e,t,n,r,i,a,o,s){let c=r?n.fanChartNominal:n.fanChart;if(c.length===0)return;let l=i+64,u=i+o-16,d=a+36,f=a+s-28,p=c.map(e=>e.age),m=c.flatMap(e=>[e.p10,e.p50,e.p90]),h=Math.min(...p),g=Math.max(...p),_=Math.min(0,...m),v=Math.max(1,...m),y=(v-_)*.08||1,b=e=>l+(e-h)/Math.max(1,g-h)*(u-l),x=e=>f-(e-(_-y))/(v+y-(_-y))*(f-d);ke(e,i,a,o,s,16),e.fillStyle=`#ffffff`,e.fill(),e.strokeStyle=`#dbe4ee`,e.stroke(),e.fillStyle=`#0f172a`,e.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.fillText(`资产曲线（${r?`名义值`:`今日购买力`}）`,i+20,a+26);for(let t=0;t<=4;t+=1){let n=_-y+(v+y-(_-y))*t/4,r=x(n);e.strokeStyle=`#e2e8f0`,e.lineWidth=1,e.beginPath(),e.moveTo(l,r),e.lineTo(u,r),e.stroke(),e.fillStyle=`#64748b`,e.font=`400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.textAlign=`right`,e.fillText(Ae(n),l-8,r+4),e.textAlign=`left`}let S=g-h>40?10:g-h>20?5:2;for(let t=Math.ceil(h/S)*S;t<=g;t+=S)e.fillStyle=`#64748b`,e.font=`400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.textAlign=`center`,e.fillText(`${t}`,b(t),f+20);e.textAlign=`left`,e.beginPath(),c.forEach((t,n)=>{let r=b(t.age),i=x(t.p90);n===0?e.moveTo(r,i):e.lineTo(r,i)});for(let t=c.length-1;t>=0;--t){let n=c[t];n&&e.lineTo(b(n.age),x(n.p10))}e.closePath(),e.fillStyle=`rgba(96, 165, 250, 0.24)`,e.fill(),e.beginPath(),c.forEach((t,n)=>{let r=b(t.age),i=x(t.p50);n===0?e.moveTo(r,i):e.lineTo(r,i)}),e.strokeStyle=`#1d4ed8`,e.lineWidth=3,e.lineJoin=`round`,e.stroke(),e.strokeStyle=`#94a3b8`,e.lineWidth=1,e.beginPath(),e.moveTo(l,x(0)),e.lineTo(u,x(0)),e.stroke();let C=b(t.planRetireAge);e.strokeStyle=`#ea580c`,e.setLineDash([5,4]),e.beginPath(),e.moveTo(C,d),e.lineTo(C,f),e.stroke(),e.setLineDash([]),e.fillStyle=`#ea580c`,e.font=`600 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.fillText(`退休`,C+4,d+12)}function ke(e,t,n,r,i,a){let o=Math.min(a,r/2,i/2);e.beginPath(),e.moveTo(t+o,n),e.arcTo(t+r,n,t+r,n+i,o),e.arcTo(t+r,n+i,t,n+i,o),e.arcTo(t,n+i,t,n,o),e.arcTo(t,n,t+r,n,o),e.closePath()}function Ae(e){let t=Math.abs(e);return t>=1e8?`${(e/1e8).toFixed(1)} 亿`:t>=1e4?`${(e/1e4).toFixed(0)} 万`:`${Math.round(e)}`}function je(e,t){let n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=t,document.body.append(r),r.click(),r.remove(),window.setTimeout(()=>URL.revokeObjectURL(n),1e3)}var Me=`retire-sim.ui.v1`,Ne={conservative:`保守`,base:`基准`,optimistic:`乐观`};function Pe(e){return JSON.parse(JSON.stringify(e))}function Fe(e){let t=e.events;if(!Array.isArray(t))return!1;let n=(e.endAge??95)-1,r=!1;for(let i of t){if(typeof i.age!=`number`||!Number.isFinite(i.age))continue;let t=Math.max(e.currentAge,Math.min(n,Math.round(i.age)));t!==i.age&&(i.age=t,r=!0)}return r}function w(){return{input:o(`base`),nominal:!1,activePreset:`base`,compare:T()}}function T(){return[{key:`conservative`,label:Ne.conservative,input:o(`conservative`)},{key:`base`,label:Ne.base,input:o(`base`)}]}function Ie(e){return{input:o(e),nominal:!1,activePreset:e,compare:T()}}function Le(){try{let e=localStorage.getItem(Me);if(!e)return w();let t=JSON.parse(e);if(!D(t.input))return w();let n=t.activePreset&&i.includes(t.activePreset)?t.activePreset:null,r=t.input;return Fe(r),{input:r,nominal:t.nominal!==!1,activePreset:n,compare:Re(t.compare)}}catch{return w()}}function E(e){try{localStorage.setItem(Me,JSON.stringify({version:1,input:e.input,nominal:e.nominal,activePreset:e.activePreset,compare:e.compare}))}catch{}}function Re(e){if(!Array.isArray(e))return T();let t=[];for(let n of e.slice(0,3))D(n)&&D(n.input)&&t.push({key:typeof n.key==`string`?n.key:`compare-${t.length}`,label:typeof n.label==`string`?n.label:`未命名情景`,input:n.input});return t.length>=2?t:T()}function D(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function ze(e){if(!D(e))return null;let t=[e.inputs,e.input,e.simInput,e.scenarioInput];for(let e of t)if(D(e)&&typeof e.currentAge==`number`)return e;return typeof e.currentAge==`number`&&D(e.assets)?e:null}var Be={basic:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="6.5" r="3"/><path d="M4.5 16c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke-linecap="round"/></svg>`,income:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 15V5M6 9l4-4 4 4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16.5h12" stroke-linecap="round"/></svg>`,assets:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8H10Z" stroke-linejoin="round"/><path d="M12.6 3.9A6.8 6.8 0 0 1 16.1 7.4H12.6Z" stroke-linejoin="round"/></svg>`,retire:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 15.5h14" stroke-linecap="round"/><path d="M5 15.5c0-4.2 2.2-7 6-8.4" stroke-linecap="round"/><circle cx="13.6" cy="5.4" r="1.8"/></svg>`,market:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.5 15.5V11M8 15.5V7M12.5 15.5V9M17 15.5V4.5" stroke-linecap="round"/></svg>`,pension:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3l6 2.4v4.3c0 3.4-2.4 5.9-6 7.3-3.6-1.4-6-3.9-6-7.3V5.4Z" stroke-linejoin="round"/><path d="M7.4 9.8l1.8 1.8 3.4-3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,health:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 16.5S3.5 12.7 3.5 8.2A3.4 3.4 0 0 1 10 6.4a3.4 3.4 0 0 1 6.5 1.8c0 4.5-6.5 8.3-6.5 8.3Z" stroke-linejoin="round"/></svg>`,sim:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="13" height="13" rx="3"/><circle cx="7.4" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="12.6" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="12.4" r="1" fill="currentColor" stroke="none"/></svg>`},Ve=[{id:`basic`,title:`基础`,subtitle:`年龄与退休计划`,open:!0},{id:`income`,title:`收入与储蓄`,subtitle:`工作期现金流`,open:!0},{id:`assets`,title:`资产分桶`,subtitle:`现金 / 固收 / 权益`,open:!0},{id:`retire`,title:`退休支出`,subtitle:`宅家档月支出`,open:!0},{id:`market`,title:`市场假设`,subtitle:`通胀、收益、波动、费率`,open:!1},{id:`pension`,title:`社保养老金`,subtitle:`月额、起领、指数化`,open:!1},{id:`health`,title:`健康与照护`,subtitle:`自由活动年数与照护成本`,open:!1},{id:`sim`,title:`模拟参数`,subtitle:`路径数、种子、目标成功率`,open:!1}],O=[{path:`currentAge`,label:`当前年龄`,min:25,max:60,step:1,unit:`岁`,group:`basic`},{path:`planRetireAge`,label:`计划退休年龄`,min:e=>e.currentAge+1,max:75,step:1,unit:`岁`,group:`basic`,hint:`结果里的“计划年龄成功率”按这个年龄计算。`},{path:`monthlyIncome`,label:`月收入（税后）`,min:5e3,max:1e5,step:1e3,unit:`元`,group:`income`},{path:`monthlySpendNow`,label:`当前月支出`,min:3e3,max:8e4,step:500,unit:`元`,group:`income`},{path:`monthlySaving`,label:`月储蓄`,min:0,max:e=>e.monthlyIncome,step:500,unit:`元`,group:`income`,hint:`工作期按这个金额入账；与「收入 − 支出」偏差 >5% 时引擎会给出提示。`},{path:`assets.cash`,label:`现金 / 货基`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`assets.bond`,label:`固收`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`assets.equity`,label:`权益`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`monthlySpendRetireBase`,label:`退休后月支出（宅家档）`,min:3e3,max:6e4,step:500,unit:`元`,group:`retire`,hint:`周边档 ×1.4、旅居档 ×2.0；三档分别独立模拟，不做线性外推。`},{path:`inflation`,label:`年通胀率`,min:0,max:.06,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.cash.mean`,label:`现金名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.cash.vol`,label:`现金波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.bond.mean`,label:`固收名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.bond.vol`,label:`固收波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.equity.mean`,label:`权益名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.equity.vol`,label:`权益波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`feeRate`,label:`综合年费率`,min:0,max:.03,step:5e-4,unit:`%`,group:`market`,scale:100,digits:2,hint:`收益率按费前口径输入；若引用已计提年化，请把费率设为 0，避免二次扣费。`},{path:`pension.monthly`,label:`养老金月额`,min:0,max:3e4,step:100,unit:`元`,group:`pension`},{path:`pension.startAge`,label:`起领年龄`,min:50,max:70,step:1,unit:`岁`,group:`pension`},{path:`pension.indexation`,label:`指数化系数`,min:0,max:1.5,step:.1,unit:`倍`,group:`pension`,digits:1},{path:`health.healthyLifeEndMean`,label:`自由活动终点均值`,min:60,max:95,step:1,unit:`岁`,group:`health`},{path:`health.healthyLifeEndSd`,label:`自由活动终点标准差`,min:2,max:12,step:1,unit:`岁`,group:`health`},{path:`health.lifestyleAdjustYears`,label:`生活方式修正`,min:-10,max:10,step:1,unit:`年`,group:`health`},{path:`health.careProbability`,label:`终身需照护概率`,min:0,max:1,step:.05,unit:`%`,group:`health`,scale:100,digits:0},{path:`health.careYearsMean`,label:`条件照护年数均值`,min:0,max:20,step:.5,unit:`年`,group:`health`,digits:1},{path:`health.careYearsSd`,label:`条件照护年数标准差`,min:0,max:10,step:.5,unit:`年`,group:`health`,digits:1},{path:`health.careAnnualCost`,label:`照护年成本`,min:0,max:2e5,step:5e3,unit:`元`,group:`health`},{path:`health.medicalInflation`,label:`医疗 / 照护通胀`,min:0,max:.1,step:.001,unit:`%`,group:`health`,scale:100,digits:1},{path:`mc.paths`,label:`蒙特卡洛路径数`,min:1e3,max:2e4,step:1e3,unit:`条`,group:`sim`},{path:`targetSuccessRate`,label:`目标成功率`,min:.7,max:.95,step:.01,unit:`%`,group:`sim`,scale:100,digits:0,hint:`用于判断“最早达标年龄”和可达预算档。`}];function He(e,n,r){let i=n.input,a=o(n.activePreset??`base`),s=t(i.assets),c=Ve.map(e=>{let t=O.filter(t=>t.group===e.id),n=e.id===`assets`?`<div class="asset-summary">
            <span>合计 <strong data-asset-total>${u(s)}</strong></span>
            <span data-asset-mix>${Xe(i,s)}</span>
          </div>`:``;return`<details class="field-group" ${e.open?`open`:``}>
      <summary>
        <span class="group-heading">
          <span class="group-icon" aria-hidden="true">${Be[e.id]}</span>
          <span class="group-title">${e.title}</span>
        </span>
        <span class="group-subtitle">${e.subtitle}</span>
      </summary>
      <div class="field-list">
        ${t.map(e=>Ue(e,i,a)).join(``)}
        ${n}
        ${e.id===`sim`?We(i):``}
      </div>
    </details>`}).join(``);e.innerHTML=`
    <div class="panel-heading">
      <div>
        <h2>输入参数</h2>
        <p class="muted">拖动滑块或直接输入数字，两者实时联动。所有数据只留在本机。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-action="reset">恢复基准默认</button>
        <button type="button" class="btn btn-ghost" data-action="import">导入 JSON</button>
      </div>
    </div>
    <div class="preset-row">
      <span class="preset-label">预设</span>
      ${[`conservative`,`base`,`optimistic`].map(e=>`<button type="button" class="chip ${n.activePreset===e?`is-active`:``}" data-preset="${e}">
              ${e===`conservative`?`保守`:e===`base`?`基准`:`乐观`}
              <small>${o(e).planRetireAge} 岁退休</small>
            </button>`).join(``)}
      <span class="chip chip--muted">${n.activePreset?`已载入预设`:`自定义`}</span>
    </div>
    ${c}
    ${Ge(i)}
    <div class="panel-footer-actions">
      <button type="button" class="btn btn-primary" data-action="simulate">重新模拟</button>
      <span class="muted small">修改参数后会自动重新模拟（防抖 250ms）。</span>
    </div>
  `,Ke(e,n,a,r)}function Ue(e,t,n){let r=M(t,e.path),i=e.scale??1,a=e.digits??0,o=j(e.min,t),s=j(e.max,t),c=N(r*i,a),l=N(o*i,a),u=N(s*i,a),d=N(e.step*i,a),f=N(M(n,e.path)*i,e.digits??0),p=`field-${e.path.replaceAll(`.`,`-`)}`;return`<div class="field" data-field="${e.path}">
    <div class="field-head">
      <label for="${p}">${e.label}</label>
      <span class="field-value">
        <input id="${p}" type="number" inputmode="decimal" value="${c}"
          min="${l}" max="${u}" step="${d}"
          data-path="${e.path}" data-role="number" data-scale="${i}" data-digits="${a}" />
        <span class="field-unit">${e.unit}</span>
        <button type="button" class="icon-btn" title="恢复默认" data-role="reset" data-path="${e.path}" data-default="${f}">↺</button>
      </span>
    </div>
    <input type="range" value="${c}" min="${l}" max="${u}" step="${d}"
      data-path="${e.path}" data-role="range" data-scale="${i}" aria-label="${e.label}" />
    ${e.hint?`<p class="field-hint">${e.hint}</p>`:``}
  </div>`}function We(e){return`<div class="field field--plain" data-field="mc.seed">
    <div class="field-head">
      <label for="field-mc-seed">随机种子</label>
      <span class="field-value">
        <input id="field-mc-seed" type="number" inputmode="numeric" step="1" value="${e.mc?.seed??20261208}"
          data-path="mc.seed" data-role="number" data-scale="1" data-digits="0" />
        <button type="button" class="icon-btn" title="恢复默认" data-role="reset" data-path="mc.seed" data-default="20261208">↺</button>
      </span>
    </div>
    <p class="field-hint">同输入 + 同种子 ⇒ 结果可复现。默认 20261208。</p>
  </div>`}function Ge(e){let t=e.events??[];return`<details class="field-group" open>
    <summary><span class="group-title">大事件</span><span class="group-subtitle">按年龄年初一次性计入</span></summary>
    <div class="events">
      ${t.length===0?`<p class="muted small">暂无大事件。负数为支出，正数为收入。</p>`:t.map((t,n)=>`<div class="event-row" data-event-index="${n}">
                  <label>年龄<input type="number" min="${e.currentAge}" max="${(e.endAge??95)-1}" step="1" value="${t.age}" data-event-field="age" data-event-index="${n}" /></label>
                  <label>金额<input type="number" step="10000" value="${t.amount}" data-event-field="amount" data-event-index="${n}" /></label>
                  <label class="event-label">说明<input type="text" maxlength="24" value="${g(t.label)}" data-event-field="label" data-event-index="${n}" /></label>
                  <button type="button" class="icon-btn" title="删除事件" data-event-remove="${n}">✕</button>
                </div>`).join(``)}
      <button type="button" class="btn btn-ghost" data-action="add-event">+ 添加事件</button>
    </div>
  </details>`}function Ke(e,t,n,r){e.querySelectorAll(`input[data-role="range"], input[data-role="number"]`).forEach(n=>{let i=n.dataset.path;i&&(n.dataset.role,n.addEventListener(`input`,()=>{let a=Number(n.dataset.scale??`1`),o=Number(n.value);if(!Number.isFinite(o))return;let s=O.find(e=>e.path===i),c=s?j(s.min,t.input):-1/0,l=s?j(s.max,t.input):1/0,u=_(o/a,c,l);Je(t.input,i,u),A(e,i,u,s,t.input),k(e,t.input),r.onChange()}),n.addEventListener(`blur`,()=>{let a=Number(n.dataset.scale??`1`),o=O.find(e=>e.path===i),s=o?j(o.min,t.input):-1/0,c=o?j(o.max,t.input):1/0,l=M(t.input,i),u=_(Number(n.value)/a,s,c);Je(t.input,i,u),A(e,i,u,o,t.input),k(e,t.input),u!==l&&r.onChange()}))}),e.querySelectorAll(`button[data-role="reset"]`).forEach(i=>{i.addEventListener(`click`,()=>{let a=i.dataset.path;if(!a)return;let o=O.find(e=>e.path===a),s=M(n,a);Je(t.input,a,s),A(e,a,s,o,t.input),k(e,t.input),r.onChange()})}),e.querySelectorAll(`[data-preset]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.preset;t&&r.onPreset(t)})}),e.querySelectorAll(`[data-action]`).forEach(e=>{e.addEventListener(`click`,()=>{switch(e.dataset.action){case`reset`:r.onReset();break;case`import`:r.onImport();break;case`simulate`:r.onChange();break;case`add-event`:Ye(t.input),r.onRerender(),r.onChange()}})}),e.querySelectorAll(`[data-event-remove]`).forEach(e=>{e.addEventListener(`click`,()=>{let n=Number(e.dataset.eventRemove);Array.isArray(t.input.events)&&(t.input.events.splice(n,1),r.onRerender(),r.onChange())})}),e.querySelectorAll(`[data-event-field]`).forEach(e=>{e.addEventListener(`input`,()=>{let n=Number(e.dataset.eventIndex),i=e.dataset.eventField,a=(t.input.events??[])[n];if(i&&a){if(i===`label`)a.label=e.value;else{let n=Number(e.value);Number.isFinite(n)&&(i===`age`?a.age=_(Math.round(n),t.input.currentAge,(t.input.endAge??95)-1):a.amount=n)}r.onChange()}})}),k(e,t.input)}function k(e,n){n.planRetireAge=_(n.planRetireAge,n.currentAge+1,75),n.monthlySaving=_(n.monthlySaving,0,n.monthlyIncome),Fe(n)&&qe(e,n);let r=t(n.assets),i=e.querySelector(`[data-asset-total]`);i&&(i.textContent=u(r));let a=e.querySelector(`[data-asset-mix]`);a&&(a.textContent=Xe(n,r));let o=O.find(e=>e.path===`monthlySaving`);o&&A(e,`monthlySaving`,n.monthlySaving,o,n);let s=O.find(e=>e.path===`planRetireAge`);s&&A(e,`planRetireAge`,n.planRetireAge,s,n)}function qe(e,t){e.querySelectorAll(`input[data-event-field="age"]`).forEach(e=>{let n=Number(e.dataset.eventIndex),r=t.events?.[n];r&&document.activeElement!==e&&(e.min=String(t.currentAge),e.max=String((t.endAge??95)-1),e.value=String(r.age))})}function A(e,t,n,r,i){let a=r?.digits??0,o=r?.scale??1,s=N(n*o,a),c=r?j(r.min,i):void 0,l=r?j(r.max,i):void 0;e.querySelectorAll(`input[data-path="${Ze(t)}"]`).forEach(e=>{(e.dataset.role===`number`||e.dataset.role===`range`)&&(c!==void 0&&l!==void 0&&(e.min=String(N(c*o,a)),e.max=String(N(l*o,a))),(document.activeElement!==e||e.dataset.role===`range`)&&(e.value=String(s)))})}function j(e,t){return typeof e==`function`?e(t):e}function M(e,t){let n=e;for(let e of t.split(`.`)){if(typeof n!=`object`||!n)return 0;n=n[e]}return typeof n==`number`?n:0}function Je(e,t,n){let r=t.split(`.`),i=e;for(let e=0;e<r.length-1;e+=1){let t=r[e];if(!t)return;let n=i[t];typeof n==`object`&&n||(i[t]={}),i=i[t]}let a=r[r.length-1];a&&(i[a]=n)}function Ye(e){let t=e.events??[],n=Math.min(e.planRetireAge,(e.endAge??95)-1);t.push({age:n,amount:-1e5,label:`新事件`,kind:`other`}),e.events=t}function Xe(e,t){return t<=0?`现金 0% · 固收 0% · 权益 0%`:`现金 ${d(e.assets.cash/t,0)} · 固收 ${d(e.assets.bond/t,0)} · 权益 ${d(e.assets.equity/t,0)}`}function N(e,t){let n=10**t,r=Math.round(e*n)/n;return Object.is(r,-0)?0:r}function Ze(e){return e.replaceAll(`"`,`\\"`)}var Qe=document.querySelector(`#app`);if(!Qe)throw Error(`缺少 #app 挂载点`);var P=Le(),F={status:`idle`,message:`等待模拟…`},I={status:`idle`,bundles:[],message:`尚未运行对比`},$e=0,et=0,L=null,R=null,z=null,B=new Date,tt=null;Qe.innerHTML=`
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" role="presentation">
            <defs>
              <linearGradient id="brand-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#134e4a" />
                <stop offset="100%" stop-color="#0f766e" />
              </linearGradient>
            </defs>
            <rect x="1" y="1" width="38" height="38" rx="12" fill="url(#brand-sky)" />
            <circle cx="26.5" cy="14.5" r="4.6" fill="#5eead4" />
            <path d="M5 27.5c4.6-5.6 8.4-7.2 12.2-4.6 3.4 2.3 6.2 2.4 9.4.2 2.6-1.8 5.2-2.2 8.4-1" fill="none" stroke="#ccfbf1" stroke-width="2.2" stroke-linecap="round" opacity="0.9" />
            <path d="M5 33h30" stroke="#99f6e4" stroke-width="2" stroke-linecap="round" opacity="0.55" />
            <circle cx="14" cy="19.2" r="3.1" fill="#f0fdfa" />
            <path d="M11.6 22.6l-1.6 5.2M16.4 22.6l1.6 5.2M12.2 26.2h3.6" stroke="#0f766e" stroke-width="1.5" stroke-linecap="round" />
          </svg>
        </span>
        <div>
          <h1>退休人生模拟器</h1>
          <p>最早哪年能退？退了够不够花？</p>
        </div>
      </div>
      <div class="topbar-actions">
        <a class="btn btn-ghost" href="./">← 像素游戏</a>
        <span class="global-status" id="global-status">准备中…</span>
        <label class="toggle">
          <input type="checkbox" id="nominal-toggle" />
          <span>名义值</span>
        </label>
        <button type="button" class="btn btn-ghost" id="install-btn" hidden>安装到桌面</button>
      </div>
    </div>
    <div class="disclaimer-bar">
      <strong>${c}</strong>
      <span>不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器。</span>
    </div>
  </header>
  <main class="app-shell">
    <section class="hero card">
      <div class="hero-copy">
        <span class="eyebrow">本地优先 · 离线可用 · 无后端</span>
        <h2>把“什么时候退休”变成一条可玩的曲线</h2>
        <p>输入年龄、资产、收支与收益假设，模拟数千到上万条随机路径，看看最早退休年龄、钱够不够、能过哪种退休生活，以及健康允许自由活动多少年。</p>
      </div>
      <div class="hero-side">
        <svg class="hero-art" viewBox="0 0 280 108" role="presentation" aria-hidden="true">
          <defs>
            <linearGradient id="hero-horizon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#5eead4" stop-opacity="0.5" />
              <stop offset="100%" stop-color="#0f766e" stop-opacity="0.05" />
            </linearGradient>
            <linearGradient id="hero-path" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#f59e0b" />
              <stop offset="55%" stop-color="#0f766e" />
              <stop offset="100%" stop-color="#0ea5e9" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="280" height="108" rx="14" fill="#f2faf8" />
          <circle cx="228" cy="30" r="17" fill="url(#hero-horizon)" stroke="#99f6e4" stroke-width="1.2" />
          <path d="M22 82c34-1 58-16 76-40 12-16 28-24 46-24 22 0 38 12 50 30 9 14 22 22 42 24" fill="none" stroke="url(#hero-path)" stroke-width="3" stroke-linecap="round" />
          <path d="M22 88h236" stroke="#cfe9e4" stroke-width="1.2" stroke-dasharray="3 5" />
          <g fill="#ffffff" stroke="#0f766e" stroke-width="2">
            <circle cx="45" cy="75" r="4.2" />
            <circle cx="103" cy="47" r="4.2" />
            <circle cx="143" cy="24" r="4.2" />
            <circle cx="216" cy="62" r="4.2" />
          </g>
          <g class="hero-art-labels" fill="#0f766e" font-size="9" font-weight="700">
            <text x="36" y="99">今天</text>
            <text x="94" y="99">攒钱</text>
            <text x="132" y="99">退休</text>
            <text x="205" y="99">慢慢花</text>
          </g>
        </svg>
        <ul class="hero-points">
          <li><span class="point-dot" aria-hidden="true"></span>P10 悲观情形与 P90 乐观情形同屏</li>
          <li><span class="point-dot" aria-hidden="true"></span>三档退休预算独立模拟</li>
          <li><span class="point-dot" aria-hidden="true"></span>可导出 JSON / PNG，可离线重开</li>
        </ul>
      </div>
    </section>
    <section class="layout">
      <aside id="input-panel" class="card input-panel"></aside>
      <div id="results-panel" class="card results-panel"></div>
    </section>
    <section id="compare-section" class="card compare-section"></section>
    <section id="export-section" class="card export-section"></section>
    <footer class="app-footer">
      <p><strong>${c}</strong>。${s.replace(c,``).replace(/^。/,``)}</p>
      <p class="muted small">已知简化：三资产桶独立抽样（不建模相关性）；不含房产、年金险、公积金；健康维度是简化抽样，不构成精算结论。</p>
    </footer>
  </main>
  <div class="sticky-kpi" id="sticky-kpi">
    <div><span>最早退休 P50</span><strong data-sticky="earliest">—</strong></div>
    <div><span>成功率</span><strong data-sticky="success">—</strong></div>
    <div><span>95 岁终值 P50</span><strong data-sticky="terminal">—</strong></div>
    <div><span>自由年数 P50</span><strong data-sticky="freeYears">—</strong></div>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <input type="file" id="import-file" accept=".json,application/json" hidden />
`;var nt=$(`#input-panel`),rt=$(`#results-panel`),it=$(`#compare-section`),V=$(`#export-section`),at=$(`#sticky-kpi`),H=$(`#global-status`),U=$(`#nominal-toggle`),W=$(`#import-file`),ot=$(`#install-btn`),st=$(`#toast`);U.checked=P.nominal,G(),q(),J(),Y(),X(),K(),U.addEventListener(`change`,()=>{P.nominal=U.checked,E(P),q(),J(),Y(),X()}),ot.addEventListener(`click`,async()=>{tt&&=(await tt.prompt(),(await tt.userChoice).outcome===`accepted`&&(ot.hidden=!0),null)}),window.addEventListener(`beforeinstallprompt`,e=>{e.preventDefault(),tt=e,ot.hidden=!1}),window.addEventListener(`appinstalled`,()=>{ot.hidden=!0}),W.addEventListener(`change`,async()=>{let e=W.files?.[0];if(W.value=``,e)try{let t=await e.text(),n=ze(JSON.parse(t));if(!n)throw Error(`没有找到可识别的 SimInput（需要 currentAge / assets / returns 等字段）`);r(n);let i=_t(n);P.input=n,P.activePreset=i,P.nominal=!i&&P.nominal,U.checked=P.nominal,I={status:`idle`,bundles:[],message:`尚未运行对比`},E(P),G(),J(),Y(),Q(`已导入场景并开始重新模拟`),K()}catch(e){Q(`导入失败：${e instanceof Error?e.message:String(e)}`,!0)}}),vt();function G(){He(nt,P,{onChange:ct,onRerender:G,onReset:()=>{P=w(),U.checked=P.nominal,I={status:`idle`,bundles:[],message:`尚未运行对比`},E(P),G(),J(),K()},onImport:()=>W.click(),onPreset:e=>{P=Ie(e),U.checked=P.nominal,I={status:`idle`,bundles:[],message:`尚未运行对比`},E(P),G(),J(),K()}})}function ct(){P.activePreset&&(P.activePreset=null),P.input.id=`custom`,P.input.label=`自定义情景`,E(P),P.compare.some(e=>e.key===`current`)&&(P.compare=P.compare.map(e=>e.key===`current`?{key:`current`,label:`当前自定义`,input:Pe(P.input)}:e),E(P),I={status:`idle`,bundles:I.bundles.filter(e=>e.key!==`current`),message:`当前情景已变化，请刷新对比`},J()),lt()}function lt(){z!==null&&window.clearTimeout(z),z=window.setTimeout(()=>{z=null,K()},250)}function K(){z!==null&&(window.clearTimeout(z),z=null);try{r(P.input)}catch(t){F={status:`error`,message:`输入校验失败`,error:`${t instanceof e?`${t.field}：`:``}${t instanceof Error?t.message:String(t)}`},q(),Y(),X(),Z();return}L?.terminate();let t=++$e,n=dt(P.input,`current`),i=new Worker(new URL(new URL(`simWorker-Dd5KKJ4t.js`,import.meta.url).href,``+import.meta.url),{type:`module`});L=i,F={status:`running`,message:`正在运行主场景蒙特卡洛…`},B=new Date,q(),Y(),X(),Z(),i.addEventListener(`message`,e=>{let n=e.data;if(n.id===t)switch(n.type){case`progress`:F={...F,status:F.main?`partial`:`running`,message:n.message},q(),Z();break;case`main`:F={...F,status:`partial`,main:n.result,message:`主结果已出，正在计算预算档与最早退休年龄…`},q(),X(),Z();break;case`tiers`:F={...F,tiers:n.tiers,message:`三档预算已出，正在扫描最早退休年龄…`},q();break;case`scan`:F={...F,scan:n.scan,message:`最早退休年龄扫描完成，正在收尾…`},q(),X();break;case`done`:F={...F,status:`ready`,message:`模拟完成`},q(),X(),Y(),Z(),ft(),i.terminate(),L===i&&(L=null);break;case`error`:F={...F,status:`error`,message:`模拟失败`,error:n.message},q(),Z(),i.terminate(),L===i&&(L=null)}}),i.addEventListener(`error`,e=>{t===$e&&(F={...F,status:`error`,message:`模拟失败`,error:e.message||`Web Worker 运行失败`},q(),Z())}),i.postMessage({id:t,kind:`current`,input:P.input,options:n})}function ut(){let e=P.compare;if(e.length<2){I={...I,status:`error`,error:`至少选择 2 个情景`},J();return}for(let t of e)try{r(t.input)}catch(e){I={...I,status:`error`,error:`${t.label} 输入无效：${e instanceof Error?e.message:String(e)}`},J();return}R?.terminate();let t=++et,n=new Worker(new URL(new URL(`simWorker-Dd5KKJ4t.js`,import.meta.url).href,``+import.meta.url),{type:`module`});R=n;let i=dt(e[0]?.input??P.input,`compare`);I={status:`running`,bundles:[],message:`正在计算对比情景…`},J(),n.addEventListener(`message`,e=>{let r=e.data;if(r.id===t){if(r.type===`progress`)I={...I,message:r.message},J();else if(r.type===`compareScenario`){let e=[...I.bundles.filter(e=>e.key!==r.bundle.key),r.bundle];I={...I,bundles:e},J()}else r.type===`done`?(I={...I,status:`ready`,message:`对比完成`},J(),n.terminate(),R===n&&(R=null)):r.type===`error`&&(I={...I,status:`error`,error:r.message},J(),n.terminate(),R===n&&(R=null))}}),n.addEventListener(`error`,e=>{t===et&&(I={...I,status:`error`,error:e.message||`对比计算失败`},J())}),n.postMessage({id:t,kind:`compare`,scenarios:e.map(e=>({key:e.key,label:e.label,input:e.input})),options:i})}function dt(e,t){let n=Math.max(1e3,Math.min(2e4,e.mc?.paths??1e4)),r=t===`current`?n:Math.min(n,3e3);return{seed:e.mc?.seed,paths:r,tierPaths:r,scanPaths:Math.min(r,t===`current`?2e3:600),targetSuccessRate:e.targetSuccessRate,spendTier:`home`,scanFrom:t===`current`?e.currentAge:void 0,scanTo:t===`current`?Math.min((e.endAge??95)-1,e.planRetireAge+20):void 0,scanStep:1}}function ft(){I.status===`idle`&&P.compare.length>=2&&ut()}function q(){ue(rt,P.input,F,P.nominal)}function J(){xe(it,P.compare,I,P.nominal,{onRefresh:ut,onAddCurrent:pt,onRemove:e=>{P.compare.length<=2?Q(`至少保留 2 个情景`):(P.compare=P.compare.filter(t=>t.key!==e),I.bundles=I.bundles.filter(t=>t.key!==e),I={...I,status:I.bundles.length>=2?`ready`:`idle`},E(P),J())}})}function pt(){if(!F.main||!F.scan||!F.tiers){Q(`当前模拟尚未完成`);return}let e={key:`current`,label:`当前自定义`,input:Pe(P.input)},t=P.compare.findIndex(e=>e.key===`current`);if(t>=0)P.compare[t]=e;else if(P.compare.length<3)P.compare.push(e);else{Q(`最多对比 3 个情景，请先移除一个`);return}E(P),J(),ut()}function Y(){let e=ht();if(!e){V.innerHTML=`
      <div class="panel-heading">
        <div><h2>导出</h2><p class="muted">主结果、预算档与最早退休年龄扫描完成后即可导出。</p></div>
      </div>
      <div class="export-placeholder">
        <p>正在等待完整结果…</p>
        <button type="button" class="btn btn-ghost" data-export-action="import">导入 JSON</button>
      </div>
      <p class="inline-disclaimer">${s}</p>
    `,mt(null);return}V.innerHTML=`
    <div class="panel-heading">
      <div>
        <h2>导出结果</h2>
        <p class="muted">JSON 含完整输入与 seed，可再次导入复算；PNG 卡片宽度 1200px，含 KPI、曲线与免责声明。</p>
      </div>
      <div class="panel-actions">
        <button type="button" class="btn btn-ghost" data-export-action="import">导入 JSON</button>
        <button type="button" class="btn btn-ghost" data-export-action="json">导出 JSON</button>
        <button type="button" class="btn btn-primary" data-export-action="png">导出 PNG</button>
      </div>
    </div>
    <div class="export-preview">
      <canvas id="export-card" class="export-card" aria-label="可导出的结果卡片预览"></canvas>
    </div>
    <p class="muted small">文件名：${g(we(P.input,B))}.json / .png</p>
    <p class="inline-disclaimer">${s}</p>
  `;let t=V.querySelector(`#export-card`);t&&De(t,e,B),mt(e)}function mt(e){V.querySelectorAll(`[data-export-action]`).forEach(t=>{t.addEventListener(`click`,()=>{let n=t.dataset.exportAction;if(n===`import`){W.click();return}if(!e)return;let r=we(P.input,B);if(n===`json`&&(Te(Ce(e,B),`${r}.json`),Q(`已导出 JSON`)),n===`png`){let e=V.querySelector(`#export-card`);e&&(Ee(e,`${r}.png`),Q(`已导出 PNG 卡片`))}})})}function ht(){return F.status!==`ready`||!F.main||!F.tiers||!F.scan?null:{input:P.input,main:F.main,tiers:F.tiers,scan:F.scan,nominal:P.nominal}}function X(){let e=de(F,P.nominal);at.querySelectorAll(`[data-sticky]`).forEach(t=>{let n=t.dataset.sticky;n&&n!==`ready`&&(t.textContent=String(e[n]))}),at.classList.toggle(`is-ready`,e.ready)}function Z(){F.status===`running`||F.status===`partial`?(H.textContent=F.message,H.dataset.state=`running`):F.status===`error`?(H.textContent=F.error??`模拟失败`,H.dataset.state=`error`):F.status===`ready`?(H.textContent=`完成 · ${d(F.main?.successRate)} 成功率 · ${f(F.scan?.percentiles.p50??null)} 最早退休 P50`,H.dataset.state=`ready`):(H.textContent=`准备中…`,H.dataset.state=`idle`)}var gt=null;function Q(e,t=!1){st.textContent=e,st.classList.toggle(`is-error`,t),st.classList.add(`is-visible`),gt!==null&&window.clearTimeout(gt),gt=window.setTimeout(()=>{st.classList.remove(`is-visible`)},3200)}function _t(e){return i.includes(e.id)?e.id:null}function $(e){let t=document.querySelector(e);if(!t)throw Error(`缺少页面元素：${e}`);return t}function vt(){`serviceWorker`in navigator&&window.addEventListener(`load`,()=>{let e=new URL(`sw.js`,document.baseURI);navigator.serviceWorker.register(e,{scope:`./`}).catch(()=>{})})}