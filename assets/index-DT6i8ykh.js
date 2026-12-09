(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=[`cash`,`bond`,`equity`],t={home:1,nearby:1.4,travel:2},n=class extends Error{code;field;constructor(e,t,n=`INVALID_INPUT`){super(t),this.name=`SimInputError`,this.code=n,this.field=e}},r={enabled:!0,upperBand:1.2,lowerBand:.8,adjustStep:.1,minSpendFactor:.7,maxSpendFactor:1.3};function i(e){if(typeof e.enabled!=`boolean`)throw new n(`guardrails.enabled`,`guardrails.enabled 必须是布尔值`);if(s(e.upperBand,`guardrails.upperBand`,1,3),s(e.lowerBand,`guardrails.lowerBand`,.1,1),s(e.adjustStep,`guardrails.adjustStep`,0,1),s(e.minSpendFactor,`guardrails.minSpendFactor`,.1,1),s(e.maxSpendFactor,`guardrails.maxSpendFactor`,1,5),e.minSpendFactor>e.maxSpendFactor)throw new n(`guardrails`,`guardrails.minSpendFactor 不能大于 maxSpendFactor`)}function a(e){let t={...r,...e};return i(t),t}function o(e){let{config:t,spendFactor:n,initialWithdrawalRate:r,currentWithdrawalRate:i}=e;return!t.enabled||r<=0||!Number.isFinite(i)?{spendFactor:n,action:`none`}:i>r*t.upperBand?{spendFactor:l(c(n*(1-t.adjustStep),t.minSpendFactor,t.maxSpendFactor)),action:`cut`}:i<r*t.lowerBand?{spendFactor:l(c(n*(1+t.adjustStep),t.minSpendFactor,t.maxSpendFactor)),action:`raise`}:{spendFactor:n,action:`none`}}function s(e,t,r,i){if(typeof e!=`number`||!Number.isFinite(e)||e<r||e>i)throw new n(t,`${t} 必须在 ${r} 到 ${i} 之间`)}function c(e,t,n){return Math.min(n,Math.max(t,e))}function l(e){return Math.round(e*1e4)/1e4}var u={healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},d={paths:1e4,seed:20261208};function f(t){if(typeof t!=`object`||!t)throw new n(`input`,`模拟输入必须是对象`);if(t.id!==void 0&&typeof t.id!=`string`)throw new n(`id`,`id 必须是字符串`);if(t.label!==void 0&&typeof t.label!=`string`)throw new n(`label`,`label 必须是字符串`);let r=b(t.currentAge,`currentAge`,18,120),i=b(t.planRetireAge,`planRetireAge`,r,120),o=t.endAge===void 0?95:b(t.endAge,`endAge`,r+1,120);if(i>o)throw new n(`planRetireAge`,`计划退休年龄 ${i} 不能大于模拟终点年龄 ${o}`);v(t.monthlyIncome,`monthlyIncome`,0),v(t.monthlySaving,`monthlySaving`,0),v(t.monthlySpendNow,`monthlySpendNow`,0),v(t.monthlySpendRetireBase,`monthlySpendRetireBase`,0),_(t.assets,`assets`);for(let n of e)v(t.assets[n],`assets.${n}`,0);_(t.returns,`returns`);for(let n of e){let e=t.returns[n];_(e,`returns.${n}`),v(e.mean,`returns.${n}.mean`,-1),v(e.vol,`returns.${n}.vol`,0)}v(t.inflation,`inflation`,-.5,.5),v(t.feeRate,`feeRate`,0,1),_(t.pension,`pension`),v(t.pension.monthly,`pension.monthly`,0);let s=b(t.pension.startAge,`pension.startAge`,0,120);if(s>o)throw new n(`pension.startAge`,`养老金起领年龄 ${s} 不能大于模拟终点年龄 ${o}`);if(v(t.pension.indexation,`pension.indexation`,0,5),t.events!==void 0){if(!Array.isArray(t.events))throw new n(`events`,`events 必须是数组`);t.events.forEach((e,t)=>g(e,t,r,o))}if(t.health!==void 0&&(_(t.health,`health`),y(t.health.healthyLifeEndMean,`health.healthyLifeEndMean`,30,120),y(t.health.healthyLifeEndSd,`health.healthyLifeEndSd`,0,40),y(t.health.lifestyleAdjustYears,`health.lifestyleAdjustYears`,-30,30),y(t.health.careProbability,`health.careProbability`,0,1),y(t.health.careYearsMean,`health.careYearsMean`,0,30),y(t.health.careYearsSd,`health.careYearsSd`,0,30),y(t.health.careAnnualCost,`health.careAnnualCost`,0,2e6),y(t.health.medicalInflation,`health.medicalInflation`,0,.3)),t.mc!==void 0&&(_(t.mc,`mc`),t.mc.paths!==void 0&&b(t.mc.paths,`mc.paths`,1,1e6),t.mc.seed!==void 0&&!Number.isSafeInteger(t.mc.seed)))throw new n(`mc.seed`,`mc.seed 必须是安全整数`);t.targetSuccessRate!==void 0&&v(t.targetSuccessRate,`targetSuccessRate`,2**-52,1),t.withdrawalTaxRate!==void 0&&v(t.withdrawalTaxRate,`withdrawalTaxRate`,0,1),t.guardrails!==void 0&&a(t.guardrails)}function p(e){f(e);let t=e.endAge??95,n=e.events??[];return{...e,id:e.id??`custom`,label:e.label??`自定义情景`,endAge:t,events:m(n,e.currentAge,t),health:{...u,...e.health},mc:{...d,...e.mc},targetSuccessRate:e.targetSuccessRate??.85,guardrails:a(e.guardrails),withdrawalTaxRate:e.withdrawalTaxRate??0}}function m(e,t,n){let r=[];for(let i of e){let e=i.repeat?.times??1,a=i.repeat?.everyYears??1;for(let o=0;o<e;o+=1){let e=i.age+o*a;e<t||e>=n||r.push({...i,age:e,label:o===0?i.label:`${i.label}（第 ${o+1} 期）`,repeat:null})}}return r.sort((e,t)=>e.age-t.age)}function h(e,t){let n=0;for(let r of e)r.age===t&&(n+=r.amount);return n}function g(e,t,r,i){if(typeof e!=`object`||!e)throw new n(`events[${t}]`,`事件必须是对象`);let a=`events[${t}]`;if(typeof e.label!=`string`||e.label.trim()===``)throw new n(`${a}.label`,`事件说明不能为空`);b(e.age,`${a}.age`,r,i),v(e.amount,`${a}.amount`),e.repeat!==void 0&&e.repeat!==null&&(_(e.repeat,`${a}.repeat`),b(e.repeat.everyYears,`${a}.repeat.everyYears`,1,50),b(e.repeat.times,`${a}.repeat.times`,1,100))}function _(e,t){if(typeof e!=`object`||!e||Array.isArray(e))throw new n(t,`${t} 必须是对象`)}function v(e,t,r=-1/0,i=1/0){if(typeof e!=`number`||!Number.isFinite(e))throw new n(t,`${t} 必须是有限数字`);if(e<r||e>i)throw new n(t,`${t} 必须在 ${r} 到 ${i} 之间`)}function y(e,t,n,r){e!==void 0&&v(e,t,n,r)}function b(e,t,r=-1/0,i=1/0){if(v(e,t,r,i),!Number.isInteger(e))throw new n(t,`${t} 必须是整数`);return e}function x(e){return e.cash+e.bond+e.equity}function ee(e){let t=null;return()=>{if(t!==null){let e=t;return t=null,e}let n=0,r=0;for(;n===0;)n=e.next();for(;r===0;)r=e.next();let i=Math.sqrt(-2*Math.log(n));return t=i*Math.sin(2*Math.PI*r),i*Math.cos(2*Math.PI*r)}}var S=[`conservative`,`base`,`optimistic`],C={conservative:{id:`conservative`,label:`保守`,currentAge:35,planRetireAge:60,endAge:95,monthlyIncome:2e4,monthlySaving:5e3,monthlySpendNow:15e3,monthlySpendRetireBase:1e4,assets:{cash:25e4,bond:4e5,equity:15e4},returns:{cash:{mean:.015,vol:.003},bond:{mean:.025,vol:.035},equity:{mean:.045,vol:.14}},inflation:.03,feeRate:.009,pension:{monthly:3e3,startAge:60,indexation:.8},events:[{age:50,amount:-3e5,label:`子女教育`,kind:`children`},{age:58,amount:-25e4,label:`父母照护`,kind:`parents`},{age:62,amount:-1e5,label:`退休启动金`,kind:`other`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85},base:{id:`base`,label:`基准`,currentAge:35,planRetireAge:55,endAge:95,monthlyIncome:3e4,monthlySaving:1e4,monthlySpendNow:2e4,monthlySpendRetireBase:13e3,assets:{cash:2e5,bond:55e4,equity:75e4},returns:{cash:{mean:.02,vol:.005},bond:{mean:.035,vol:.04},equity:{mean:.065,vol:.16}},inflation:.025,feeRate:.006,pension:{monthly:4500,startAge:60,indexation:1},events:[{age:45,amount:-3e5,label:`子女教育`,kind:`children`},{age:54,amount:-15e4,label:`换车`,kind:`house`},{age:60,amount:-2e5,label:`旅居启动`,kind:`travel`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85},optimistic:{id:`optimistic`,label:`乐观`,currentAge:35,planRetireAge:50,endAge:95,monthlyIncome:45e3,monthlySaving:18e3,monthlySpendNow:27e3,monthlySpendRetireBase:18e3,assets:{cash:3e5,bond:8e5,equity:15e5},returns:{cash:{mean:.025,vol:.005},bond:{mean:.045,vol:.05},equity:{mean:.085,vol:.18}},inflation:.02,feeRate:.004,pension:{monthly:6e3,startAge:60,indexation:1},events:[{age:42,amount:-4e5,label:`子女教育`,kind:`children`},{age:55,amount:-25e4,label:`换车`,kind:`house`},{age:62,amount:-5e5,label:`全球旅居`,kind:`travel`}],health:{healthyLifeEndMean:78,healthyLifeEndSd:6,lifestyleAdjustYears:0,careProbability:.45,careYearsMean:3.5,careYearsSd:2.5,careAnnualCost:6e4,medicalInflation:.045},mc:{paths:1e4,seed:20261208},targetSuccessRate:.85}};function w(e){let t=C[e];if(!t)throw new n(`preset`,`未知的预设场景：${String(e)}`);return JSON.parse(JSON.stringify(t))}var te=`0.1.0`,T=12,ne=1e-9;function re(e,t={}){return E(p(e),t)}function E(n,r={}){let{retireAge:i,tier:a,guardrails:s,targetSuccessRate:c,warnings:l}=ie(n,r),u={...n.assets},d=ae(n.assets),f=r.rng?ee(r.rng):null,p=r.care?{...r.care,careYears:Math.min(r.care.careYears,Math.max(0,n.endAge-r.care.careStartAge))}:null,m=n.inflation,g=n.health.medicalInflation,_=n.feeRate/T,v=Math.sqrt(T),y=[],b=1,x=0,S=!1,C=null,w=D(u);for(let r=n.currentAge;r<n.endAge;r+=1){let c=r-n.currentAge,l=(1+m)**+c,ee=(1+m)**+(c+1),te=D(u),re=te/l,E=h(n.events,r);E!==0&&oe(u,E,d);let ie=D(u),ae=r>=i;if(ae){let e=ie,i=n.monthlySpendRetireBase*t[a]*b*T*l+le({normalized:n,care:p,yearIndex:c,medicalInflation:g}),u=se(n,r)*T*(1+n.pension.indexation*m)**+c,d=Math.max(0,i-u)*(1+n.withdrawalTaxRate),f=e>ne?d/e:1/0;!S&&e>ne&&(x=Number.isFinite(f)?f:0,S=!0),b=o({config:s,spendFactor:b,initialWithdrawalRate:x,currentWithdrawalRate:f}).spendFactor}let O=0,k=0,ue=0,A=0,j=0,M=0,N=0,de=0,fe=0,P=0,F=0,pe=0,me=0,he=0,ge=!1;for(let i=0;i<T;i+=1){let o=c+i/T,s=(1+m)**+o,l=D(u),h=Math.max(0,l)*_;h!==0&&(oe(u,-h,d),M+=h,me+=h/s);let y=se(n,r)*(1+n.pension.indexation*m)**+o,x=ce({normalized:n,care:p,yearIndex:c,month:i,medicalInflation:g});if(A+=x,F+=x/s,ae){let e=n.monthlySpendRetireBase*t[a]*b*s;ue+=e,P+=e/s,k+=y,fe+=y/s;let r=Math.max(0,e+x-y)*n.withdrawalTaxRate;j+=r,pe+=r/s,oe(u,y-e-x-r,d)}else{let e=n.monthlyIncome*s,t=n.monthlySpendNow*s;O+=e,de+=e/s,ue+=t,P+=t/s,k+=y,fe+=y/s,oe(u,n.monthlySaving*s+y-x,d)}for(let t of e){let e=u[t];if(e<=0)continue;let r=f?f():0,i=n.returns[t],a=e*(i.mean/T+i.vol/v*r);u[t]+=a,N+=a,he+=a/s}D(u)<0&&(ge=!0,C===null&&(C=r))}let _e=D(u),ve=Math.max(0,ue+A+j-k),ye=ae&&ie>ne?ve/ie:0;y.push({age:r,startAssets:te,realStartAssets:re,income:O,realIncome:de,pension:k,realPension:fe,spend:ue,realSpend:P,careCost:A,realCareCost:F,events:E,realEvents:E/l,taxes:j,realTaxes:pe,investmentReturn:N,realInvestmentReturn:he,fees:M,realFees:me,endAssets:_e,realEndAssets:_e/ee,withdrawalRate:ye,shortfall:ge,depleted:_e<=0}),w=_e}let re=w/(1+m)**+(n.endAge-n.currentAge),E=p?p.healthyLifeEnd??p.careStartAge:null,O=p&&E!==null?{healthyLifeEnd:E,freeYears:Math.max(0,E-i),careStartAge:p.careStartAge,careYears:p.careYears,needsCare:p.careYears>0}:null;return{retireAge:i,spendTier:a,success:C===null,firstShortfallAge:C,depletionAge:C,initialWithdrawalRate:x,finalSpendFactor:b,terminalAssets:w,terminalRealAssets:re,healthOutcome:O,rows:y,warnings:l,meta:{engineVersion:te,deterministic:r.rng===void 0,startAge:n.currentAge,endAge:n.endAge,totalMonths:(n.endAge-n.currentAge)*T,targetSuccessRate:c}}}function ie(e,r){let i=r.retireAge??e.planRetireAge;if(!Number.isInteger(i)||i<e.currentAge||i>e.endAge)throw new n(`retireAge`,`退休年龄 ${i} 必须是 ${e.currentAge} 到 ${e.endAge} 之间的整数`);let o=r.spendTier??`home`;if(t[o]===void 0)throw new n(`spendTier`,`未知的退休生活档位：${String(o)}`);if(r.care){let{careStartAge:e,careYears:t}=r.care;if(typeof e!=`number`||!Number.isFinite(e)||e<0)throw new n(`care.careStartAge`,`照护开始年龄必须是非负有限数字`);if(typeof t!=`number`||!Number.isFinite(t)||t<0)throw new n(`care.careYears`,`照护年数必须是非负有限数字`)}let s=r.targetSuccessRate??e.targetSuccessRate;if(typeof s!=`number`||!Number.isFinite(s)||s<=0||s>1)throw new n(`targetSuccessRate`,`目标成功率必须在 (0, 1] 之间`);let c=[],l=e.monthlyIncome-e.monthlySpendNow;return Math.abs(l-e.monthlySaving)/Math.max(Math.abs(l),1)>.05&&c.push(`月储蓄 ${e.monthlySaving.toFixed(0)} 元与「月收入 − 当前月支出」= ${l.toFixed(0)} 元偏差超过 5%，已按 monthlySaving 入账。`),D(e.assets)<=0&&c.push(`初始资产为 0：退休前的资产增长全部来自月储蓄。`),e.health.medicalInflation<e.inflation&&c.push(`医疗通胀 ${(e.health.medicalInflation*100).toFixed(1)}% 低于一般通胀 ${(e.inflation*100).toFixed(1)}%，与「医疗通胀高于一般通胀」的默认假设不符。`),{retireAge:i,tier:o,guardrails:a({...e.guardrails,...r.guardrails}),targetSuccessRate:s,warnings:c}}function ae(e){let t=D(e);return t<=0?{cash:1,bond:0,equity:0}:{cash:e.cash/t,bond:e.bond/t,equity:e.equity/t}}function oe(e,t,n){t!==0&&(e.cash+=t*n.cash,e.bond+=t*n.bond,e.equity+=t*n.equity)}function D(e){return e.cash+e.bond+e.equity}function se(e,t){return t>=e.pension.startAge?e.pension.monthly:0}function ce(e){let{normalized:t,care:n,yearIndex:r,month:i,medicalInflation:a}=e;if(!n||n.careYears<=0)return 0;let o=r+i/T,s=t.currentAge+o;return s<n.careStartAge||s>=n.careStartAge+n.careYears?0:t.health.careAnnualCost*(1+a)**+o/T}function le(e){let t=0;for(let n=0;n<T;n+=1)t+=ce({...e,month:n});return t}var O=`教育性模拟，不构成投资建议。不接入真实账户、不抓取实时净值、不做自动交易，也不构成任何产品推荐；所有数据只留在本机浏览器。`,k=`教育性模拟，不构成投资建议`,ue=1e4;function A(e,t=1){return e==null||!Number.isFinite(e)?`—`:Math.abs(e)>=ue?`${(e/ue).toFixed(t)} 万`:`${Math.round(e).toLocaleString(`zh-CN`)} 元`}function j(e,t=1){return e==null||!Number.isFinite(e)?`—`:`${(e*100).toFixed(t)}%`}function M(e){return e==null||!Number.isFinite(e)?`—`:`${Number.isInteger(e)?e:e.toFixed(1)} 岁`}function N(e){return e==null||!Number.isFinite(e)?`—`:`${e.toFixed(1)} 年`}function de(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}${t(e.getMonth()+1)}${t(e.getDate())}-${t(e.getHours())}${t(e.getMinutes())}`}function fe(e){return e.toLocaleString(`zh-CN`,{year:`numeric`,month:`2-digit`,day:`2-digit`,hour:`2-digit`,minute:`2-digit`})}function P(e){return e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#39;`)}function F(e,t,n){return Math.min(n,Math.max(t,e))}var pe={width:860,height:320,left:76,right:18,top:34,bottom:40},me={width:860,height:300,left:56,right:18,top:28,bottom:38},he={width:860,height:200,left:56,right:18,top:24,bottom:38},ge={width:860,height:300,left:76,right:18,top:34,bottom:40};function _e(e,t,n){if(e.length===0)return De(`暂无资产曲线数据`);let r=pe,i=e[0]?.age??t.currentAge,a=e[e.length-1]?.age??t.endAge??95,o=e.flatMap(e=>[e.p10,e.p50,e.p90]),s=Math.min(0,...o),c=Math.max(1,...o),l=(c-s)*.08||1,u={xMin:i,xMax:Math.max(i+1,a),yMin:s-l,yMax:c+l},d=e=>r.left+(e-u.xMin)/(u.xMax-u.xMin)*(r.width-r.left-r.right),f=e=>r.height-r.bottom-(e-u.yMin)/(u.yMax-u.yMin)*(r.height-r.top-r.bottom),p=e.map(e=>`${d(e.age).toFixed(1)},${f(e.p90).toFixed(1)}`),m=[...e].reverse().map(e=>`${d(e.age).toFixed(1)},${f(e.p10).toFixed(1)}`),h=`M ${p.join(` L `)} L ${m.join(` L `)} Z`,g=e.map((e,t)=>`${t===0?`M`:`L`} ${d(e.age).toFixed(1)} ${f(e.p50).toFixed(1)}`).join(` `),_=we(u.yMin,u.yMax,5),v=Te(u.xMin,u.xMax),y=f(0),b=[],x=t.planRetireAge;b.push(Se(d(x),`退休`,`#ea580c`,r)),b.push(xe(d(t.pension.startAge),`养老金`,`#059669`,r));let ee=[...new Set((t.events??[]).map(e=>e.age))];for(let e of ee)e>=u.xMin&&e<=u.xMax&&b.push(`<line x1="${d(e).toFixed(1)}" y1="${r.top}" x2="${d(e).toFixed(1)}" y2="${r.height-r.bottom}" stroke="#7c3aed" stroke-width="1" stroke-dasharray="2 4" opacity="0.45" />`);return`<svg class="chart" viewBox="0 0 ${r.width} ${r.height}" role="img" aria-label="资产 P10/P50/P90 曲线">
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
    ${Ce(r,_.map(e=>({value:e,y:f(e)})))}
    ${_.map(e=>`<text x="${r.left-10}" y="${f(e)+4}" text-anchor="end" class="axis-label">${Ee(e)}</text>`).join(``)}
    ${v.map(e=>`<text x="${d(e)}" y="${r.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${r.left}" y1="${y}" x2="${r.width-r.right}" y2="${y}" stroke="#94a3b8" stroke-width="1" />
    <path d="${h}" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.35" stroke-width="0.6" />
    <path d="${g}" fill="none" stroke="url(#fan-line)" stroke-width="3" stroke-linejoin="round" />
    ${b.join(``)}
    <g class="legend">
      <rect x="${r.width-250}" y="8" width="14" height="14" rx="3" fill="url(#fan-band)" stroke="#7dd3fc" stroke-opacity="0.6" />
      <text x="${r.width-230}" y="20" class="axis-label">P10–P90</text>
      <line x1="${r.width-160}" y1="15" x2="${r.width-138}" y2="15" stroke="url(#fan-line)" stroke-width="3" />
      <text x="${r.width-132}" y="20" class="axis-label">P50</text>
    </g>
    <text x="${r.left}" y="20" class="chart-caption">资产曲线（${n?`名义值`:`今日购买力`}）</text>
  </svg>`}function ve(e){let t=me,n=e.successByAge;if(n.length===0)return De(`暂无成功率-年龄数据`);let r=n[0]?.age??0,i=n[n.length-1]?.age??1,a=e=>t.left+(e-r)/Math.max(1,i-r)*(t.width-t.left-t.right),o=e=>t.height-t.bottom-e*(t.height-t.top-t.bottom),s=n.map((e,t)=>`${t===0?`M`:`L`} ${a(e.age).toFixed(1)} ${o(e.successRate).toFixed(1)}`).join(` `),c=`${s} L ${a(i).toFixed(1)} ${(t.height-t.bottom).toFixed(1)} L ${a(r).toFixed(1)} ${(t.height-t.bottom).toFixed(1)} Z`,l=e.targetAge,u=l===null?``:`<circle cx="${a(l).toFixed(1)}" cy="${o(e.targetSuccessRate).toFixed(1)}" r="5" fill="#ea580c" stroke="#fff" stroke-width="2" />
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
    ${Te(r,i).map(e=>`<text x="${a(e)}" y="${t.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${t.left}" y1="${o(.7)}" x2="${t.width-t.right}" y2="${o(.7)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${t.left}" y1="${o(.95)}" x2="${t.width-t.right}" y2="${o(.95)}" stroke="#cbd5e1" stroke-dasharray="4 5" />
    <line x1="${t.left}" y1="${o(e.targetSuccessRate)}" x2="${t.width-t.right}" y2="${o(e.targetSuccessRate)}" stroke="#ea580c" stroke-width="1.5" stroke-dasharray="6 4" />
    <text x="${t.width-t.right-2}" y="${o(e.targetSuccessRate)-6}" text-anchor="end" class="chart-note">目标 ${j(e.targetSuccessRate)}</text>
    <path d="${c}" fill="url(#success-area)" stroke="none" />
    <path d="${s}" fill="none" stroke="url(#success-line)" stroke-width="3" stroke-linejoin="round" />
    ${u}
    <text x="${t.left}" y="18" class="chart-caption">成功率-年龄曲线（扫描 ${e.scan.paths.toLocaleString(`zh-CN`)} 条路径）</text>
  </svg>`}function ye(e){let t=he,n=new Map;for(let t of e.earliestAgeDistribution){let e=Math.floor(t.age/5)*5;n.set(e,(n.get(e)??0)+t.count)}let r=[...n.keys()].sort((e,t)=>e-t),i=e.scan.paths,a=Math.max(e.infeasible.share,...r.map(e=>(n.get(e)??0)/i),.01),o=(t.width-t.left-t.right)/Math.max(1,r.length+ +(e.infeasible.count>0)),s=[];if(r.forEach((e,r)=>{let c=(n.get(e)??0)/i,l=c/a*(t.height-t.top-t.bottom),u=t.left+r*o+o*.12,d=t.height-t.bottom-l;s.push(`<rect x="${u.toFixed(1)}" y="${d.toFixed(1)}" width="${(o*.76).toFixed(1)}" height="${Math.max(1,l).toFixed(1)}" rx="4" fill="url(#bar-teal)" />`,`<text x="${(u+o*.38).toFixed(1)}" y="${(d-5).toFixed(1)}" text-anchor="middle" class="chart-note">${j(c,1)}</text>`,`<text x="${(u+o*.38).toFixed(1)}" y="${t.height-14}" text-anchor="middle" class="axis-label">${e}–${e+4}</text>`)}),e.infeasible.count>0){let n=r.length,i=e.infeasible.share,c=i/a*(t.height-t.top-t.bottom),l=t.left+n*o+o*.12;s.push(`<rect x="${l.toFixed(1)}" y="${(t.height-t.bottom-c).toFixed(1)}" width="${(o*.76).toFixed(1)}" height="${Math.max(1,c).toFixed(1)}" rx="4" fill="#ef4444" />`,`<text x="${(l+o*.38).toFixed(1)}" y="${(t.height-t.bottom-c-5).toFixed(1)}" text-anchor="middle" class="chart-note">${j(i,1)}</text>`,`<text x="${(l+o*.38).toFixed(1)}" y="${t.height-14}" text-anchor="middle" class="axis-label">无法退休</text>`)}return`<svg class="chart chart--short" viewBox="0 0 ${t.width} ${t.height}" role="img" aria-label="最早退休年龄分布">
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
  </svg>`}function be(e,t,n){let r=ge,i=e.flatMap(e=>e.points.map(e=>e.p50));if(i.length===0)return De(`暂无对比曲线`);let a=Math.min(0,...i),o=Math.max(1,...i),s=(o-a)*.08||1,c=e=>r.left+(e-t)/Math.max(1,n-t)*(r.width-r.left-r.right),l=e=>r.height-r.bottom-(e-(a-s))/(o+s-(a-s))*(r.height-r.top-r.bottom),u=we(a-s,o+s,5),d=e.map(e=>`<path d="${e.points.map((e,t)=>`${t===0?`M`:`L`} ${c(e.age).toFixed(1)} ${l(e.p50).toFixed(1)}`).join(` `)}" fill="none" stroke="${e.color}" stroke-width="2.5" stroke-linejoin="round" />`).join(``);return`<svg class="chart" viewBox="0 0 ${r.width} ${r.height}" role="img" aria-label="情景资产中位数对比">
    ${u.map(e=>`<line x1="${r.left}" y1="${l(e)}" x2="${r.width-r.right}" y2="${l(e)}" stroke="#e2e8f0" />
           <text x="${r.left-8}" y="${l(e)+4}" text-anchor="end" class="axis-label">${Ee(e)}</text>`).join(``)}
    ${Te(t,n).map(e=>`<text x="${c(e)}" y="${r.height-12}" text-anchor="middle" class="axis-label">${e} 岁</text>`).join(``)}
    <line x1="${r.left}" y1="${l(0)}" x2="${r.width-r.right}" y2="${l(0)}" stroke="#94a3b8" />
    ${d}
    <g class="legend">
      ${e.map((e,t)=>{let n=t*108;return`<line x1="${r.left+n}" y1="16" x2="${r.left+n+20}" y2="16" stroke="${e.color}" stroke-width="3" />
            <text x="${r.left+n+26}" y="20" class="axis-label">${P(e.label)}</text>`}).join(``)}
    </g>
  </svg>`}function xe(e,t,n,r){return`<line x1="${e.toFixed(1)}" y1="${r.top}" x2="${e.toFixed(1)}" y2="${r.height-r.bottom}" stroke="${n}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <text x="${(e+4).toFixed(1)}" y="${r.top+12}" fill="${n}" class="chart-note">${t}</text>`}function Se(e,t,n,r){let i=t.length*12+16,a=Math.min(Math.max(e+6,r.left),r.width-r.right-i);return`<line x1="${e.toFixed(1)}" y1="${r.top}" x2="${e.toFixed(1)}" y2="${r.height-r.bottom}" stroke="${n}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.85" />
    <g transform="translate(${a.toFixed(1)}, ${(r.top+2).toFixed(1)})">
      <rect width="${i}" height="18" rx="9" fill="${n}" />
      <text x="${i/2}" y="12.5" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${t}</text>
    </g>`}function Ce(e,t){return t.map(t=>`<line x1="${e.left}" y1="${t.y}" x2="${e.width-e.right}" y2="${t.y}" stroke="#e2e8f0" stroke-width="1" />`).join(``)}function we(e,t,n){if(!Number.isFinite(e)||!Number.isFinite(t)||t<=e)return[0];let r=(t-e)/(n-1);return Array.from({length:n},(t,n)=>e+r*n)}function Te(e,t){let n=Math.max(1,t-e),r=n>40?10:n>20?5:2,i=[],a=Math.ceil(e/r)*r;for(let e=a;e<=t;e+=r)i.push(e);return i.length===0&&i.push(Math.round(e)),i}function Ee(e){let t=Math.abs(e);return t>=1e8?`${(e/1e8).toFixed(1)} 亿`:t>=1e4?`${(e/1e4).toFixed(0)} 万`:`${Math.round(e)}`}function De(e){return`<div class="chart-empty">${P(e)}</div>`}var Oe={home:`宅家`,nearby:`周边`,travel:`旅居`};function ke(e,t,n,r){if(!n.main){e.innerHTML=`
      <div class="panel-heading">
        <div>
          <h2>模拟结果</h2>
          <p class="muted">主结果、预算档与最早退休年龄分布会分批出现，不必等全部算完。</p>
        </div>
      </div>
      ${Me(n)}
      <div class="skeleton-grid">
        ${Array.from({length:4},()=>`<div class="skeleton-card"></div>`).join(``)}
      </div>
      <div class="skeleton-chart"></div>
      <div class="skeleton-chart skeleton-chart--short"></div>
      <p class="inline-disclaimer">${k}。所有金额默认按今日购买力展示。</p>
    `;return}let i=n.main,a=r?i.terminalNominal:i.terminal,o=r?i.fanChartNominal:i.fanChart,s=n.scan,c=Fe(t),l=c?.rows??null,u=je(n.tiers),d=Pe(n.tiers,u);e.innerHTML=`
    <div class="panel-heading">
      <div>
        <h2>模拟结果</h2>
        <p class="muted">
          ${P(t.label??`自定义情景`)} · ${P(t.id??`custom`)} ·
          计划 ${t.planRetireAge} 岁退休 · 模拟至 ${t.endAge??95} 岁
        </p>
      </div>
      <div class="result-meta">
        <span class="badge">seed ${i.seed}</span>
        <span class="badge">${i.paths.toLocaleString(`zh-CN`)} 路径</span>
        <span class="badge">engine ${P(i.meta.engineVersion)}</span>
      </div>
    </div>
    ${Me(n)}
    <div class="kpi-grid">
      ${Ne(`最早退休年龄 P50`,s?M(s.percentiles.p50):`扫描中…`,s?`可行路径 ${j(s.feasibleShare)}`:`后台扫描中`)}
      ${Ne(`计划年龄成功率`,j(i.successRate),`${i.successCount.toLocaleString(`zh-CN`)} / ${i.paths.toLocaleString(`zh-CN`)} 条路径${i.successAtTarget?` · 达标`:` · 未达标`}`)}
      ${Ne(`${i.meta.endAge} 岁终值 P50`,A(a.p50),`P10 ${A(a.p10)} / P90 ${A(a.p90)}`)}
      ${Ne(`自由活动年数 P50`,N(i.health.freeYears.p50),`需照护路径 ${j(i.health.careShare)}`)}
    </div>

    <section class="result-section">
      <div class="section-heading">
        <h3>最早退休年龄分布</h3>
        <span class="muted small">目标成功率 ${s?j(s.targetSuccessRate):`—`} · 分位数只在可行路径内计算</span>
      </div>
      ${s?`<div class="stat-strip">
              <span>最早达标年龄 <strong>${s.targetAge===null?`扫描范围内未达标`:M(s.targetAge)}</strong></span>
              <span>逐路径 P10/P50/P90 <strong>${M(s.percentiles.p10)} / ${M(s.percentiles.p50)} / ${M(s.percentiles.p90)}</strong></span>
              <span>无法退休 <strong>${s.infeasible.count===0?`0 条`:`${s.infeasible.count} 条（${j(s.infeasible.share)}）`}</strong></span>
              <span>扫描范围 <strong>${s.scan.from}–${s.scan.to} 岁 / ${s.scan.paths.toLocaleString(`zh-CN`)} 路径</strong></span>
            </div>
            ${ve(s)}
            ${ye(s)}`:Re(`最早退休年龄扫描进行中…`)}
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>资产曲线</h3>
        <span class="muted small">P10 = 悲观情形，P50 = 中位情形，P90 = 乐观情形</span>
      </div>
      ${_e(o,t,r)}
      <div class="mini-stats">
        <span>${i.meta.endAge} 岁终值：P10 <strong>${A(a.p10)}</strong></span>
        <span>P50 <strong>${A(a.p50)}</strong></span>
        <span>P90 <strong>${A(a.p90)}</strong></span>
        <span>失败路径耗尽中位年龄 <strong>${M(i.depletion.p50)}</strong></span>
      </div>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>退休生活预算档</h3>
        <span class="muted small">三档分别独立模拟；当前可达最高档：${u?Oe[u]:`无`}</span>
      </div>
      <div class="tier-grid">${d}</div>
    </section>

    <section class="result-section health-card">
      <div class="section-heading">
        <h3>健康与自由年数</h3>
        <span class="muted small">健康流与财务流独立抽样</span>
      </div>
      <div class="health-grid">
        <div><span class="health-label">自由活动年数</span><strong>${N(i.health.freeYears.p50)}</strong><small>P10 ${N(i.health.freeYears.p10)} / P90 ${N(i.health.freeYears.p90)}</small></div>
        <div><span class="health-label">需照护年数（含 0）</span><strong>${N(i.health.careYears.p50)}</strong><small>P10 ${N(i.health.careYears.p10)} / P90 ${N(i.health.careYears.p90)}</small></div>
        <div><span class="health-label">仅需照护路径 P50</span><strong>${N(i.health.careYearsIfNeeded?.p50)}</strong><small>需照护路径占比 ${j(i.health.careShare)}</small></div>
        <div><span class="health-label">健康寿命终点 P50</span><strong>${M(i.health.healthyLifeEnd.p50)}</strong><small>退休后约第 ${N(i.health.freeYears.p50)} 开始受健康限制</small></div>
      </div>
      <p class="muted small">照护成本按医疗通胀 ${j(i.health.medicalInflation)} 放大，已进入资产曲线；不是额外提示项。</p>
    </section>

    <section class="result-section">
      <div class="section-heading">
        <h3>逐年表</h3>
        <span class="muted small">波动率置零的确定性财务路径，不注入健康/照护抽样；不是蒙特卡洛中位数路径，缺口行标红</span>
      </div>
      ${l?Ie(l,t,r):`<p class="muted">当前参数无法生成逐年表。</p>`}
    </section>

    ${Le(c?.warnings??[])}
    <p class="inline-disclaimer">${O}</p>
  `}function Ae(e,t){let n=e.main;if(!n)return{earliest:`—`,success:`—`,terminal:`—`,freeYears:`—`,ready:!1};let r=t?n.terminalNominal:n.terminal;return{earliest:e.scan?M(e.scan.percentiles.p50):`扫描中…`,success:j(n.successRate),terminal:A(r.p50),freeYears:N(n.health.freeYears.p50),ready:!0}}function je(e){return e?[...e].filter(e=>e.successAtTarget).sort((e,t)=>t.factor-e.factor)[0]?.tier??null:null}function Me(e){return e.status===`error`?`<div class="status-banner status-banner--error">${P(e.error??`运行失败`)}</div>`:e.status===`running`||e.status===`partial`?`<div class="status-banner">${e.status===`running`?`<span class="spinner" aria-hidden="true"></span>`:`<span class="status-dot" aria-hidden="true"></span>`}<span>${P(e.message)}</span></div>`:``}function Ne(e,t,n){return`<article class="kpi-card">
    <span class="kpi-label">${e}</span>
    <strong class="kpi-value">${t}</strong>
    <span class="kpi-detail">${n}</span>
  </article>`}function Pe(e,t){return e?e.map(e=>`<article class="tier-card${e.tier===t?` is-achievable`:``}${e.tier===`home`?` is-current`:``}">
        <div class="tier-head">
          <span class="tier-name">${e.label}</span>
          <span class="tier-factor">×${e.factor.toFixed(1)}</span>
        </div>
        <strong class="tier-monthly">${A(e.monthlySpendReal,0)} / 月</strong>
        <div class="progress"><span style="width:${Math.max(0,Math.min(100,e.successRate*100)).toFixed(1)}%"></span></div>
        <div class="tier-foot">
          <span>成功率 <strong>${j(e.successRate)}</strong></span>
          <span class="${e.successAtTarget?`ok-text`:`warn-text`}">${e.successAtTarget?`达标`:`未达标`}</span>
        </div>
        ${e.tier===`home`?`<span class="tier-note">计划年龄主结果使用此档</span>`:``}
        ${e.tier===t?`<span class="tier-note tier-note--ok">当前可达最高档</span>`:``}
      </article>`).join(``):Array.from({length:3},()=>`<div class="tier-card skeleton-card skeleton-card--tall"></div>`).join(``)}function Fe(e){try{return re(e,{retireAge:e.planRetireAge,spendTier:`home`})}catch{return null}}function Ie(e,t,n){let r=[`年龄`,`年初资产`,`工资`,`养老金`,`生活支出`,`照护`,`大事件`,`投资收益`,`费用`,`年末资产`,`状态`],i=e.map(e=>{let r=(e,t)=>n?e:t,i=r(e.startAssets,e.realStartAssets),a=r(e.income,e.realIncome),o=r(e.pension,e.realPension),s=r(e.spend,e.realSpend),c=r(e.careCost,e.realCareCost),l=r(e.events,e.realEvents),u=r(e.investmentReturn,e.realInvestmentReturn),d=r(e.fees,e.realFees),f=r(e.endAssets,e.realEndAssets),p=e.depleted?`已耗尽`:e.shortfall?`缺口`:e.age>=t.planRetireAge?`退休`:`工作`;return`<tr${e.shortfall||e.depleted?` class="row-shortfall"`:``}>
        <th scope="row">${e.age}</th>
        <td>${A(i)}</td>
        <td>${A(a)}</td>
        <td>${A(o)}</td>
        <td>${A(s)}</td>
        <td>${A(c)}</td>
        <td>${A(l)}</td>
        <td>${A(u)}</td>
        <td>${A(d)}</td>
        <td>${A(f)}</td>
        <td><span class="status-tag ${e.shortfall||e.depleted?`status-tag--bad`:``}">${p}</span></td>
      </tr>`}).join(``);return`<div class="table-scroll">
    <table class="yearly-table">
      <thead><tr>${r.map(e=>`<th scope="col">${e}</th>`).join(``)}</tr></thead>
      <tbody>${i}</tbody>
    </table>
  </div>
  <p class="muted small">单位：${n?`名义值`:`今日购买力`}。实际值由引擎按当月通胀因子折算；照护列在本确定性路径中为 0，
  整体照护成本与概率见上方健康卡。缺口行表示该年任一月末资产 < 0。</p>`}function Le(e){return e.length===0?``:`<section class="result-section warning-list">
    <div class="section-heading">
      <h3>输入提示</h3>
      <span class="muted small">由引擎按当前输入生成</span>
    </div>
    <ul>${e.map(e=>`<li>${P(e)}</li>`).join(``)}</ul>
  </section>`}function Re(e){return`<div class="skeleton-block"><span class="spinner"></span><span>${P(e)}</span></div>`}var ze={home:`宅家`,nearby:`周边`,travel:`旅居`};function Be(e,t,n,r,i){let a=n.bundles,o=a.length>=2?be(a.map((e,t)=>({label:e.label,color:[`#1d4ed8`,`#0f766e`,`#b45309`][t]??`#1d4ed8`,points:r?e.main.fanChartNominal:e.main.fanChart})),Math.min(...a.map(e=>e.main.meta.startAge)),Math.max(...a.map(e=>e.main.meta.endAge))):``;e.innerHTML=`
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
      ${t.map(e=>`<span class="compare-chip">${P(e.label)}
              <button type="button" class="icon-btn" title="移除" data-compare-remove="${P(e.key)}">✕</button>
            </span>`).join(``)}
      ${t.length>=3?`<span class="muted small">最多 3 个情景</span>`:``}
    </div>
    ${n.status===`running`?`<div class="status-banner"><span class="spinner"></span><span>${P(n.message)}</span></div>`:``}
    ${n.status===`error`?`<div class="status-banner status-banner--error">${P(n.error??`对比计算失败`)}</div>`:``}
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
           ${Ve(a,r)}`}
    <p class="inline-disclaimer">${O}</p>
    <p class="muted small">${k}；对比差异只反映输入假设与抽样结果，不代表任何产品建议。</p>
  `,e.querySelectorAll(`[data-compare-action]`).forEach(e=>{e.addEventListener(`click`,()=>{e.dataset.compareAction===`refresh`?i.onRefresh():e.dataset.compareAction===`add`&&i.onAddCurrent()})}),e.querySelectorAll(`[data-compare-remove]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.compareRemove;t&&i.onRemove(t)})})}function Ve(e,t){let n=[{label:`计划退休年龄`,value:e=>M(e.input.planRetireAge)},{label:`最早退休年龄 P50`,value:e=>`${M(e.scan.percentiles.p50)}（${j(e.scan.feasibleShare)} 可行）`},{label:`最早达标年龄`,value:e=>e.scan.targetAge===null?`未达标`:M(e.scan.targetAge)},{label:`计划年龄成功率`,value:e=>j(e.main.successRate),numeric:e=>e.main.successRate,higherIsBetter:!0},{label:`${e[0]?.main.meta.endAge??95} 岁终值 P10`,value:e=>A((t?e.main.terminalNominal:e.main.terminal).p10),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p10,higherIsBetter:!0},{label:`终值 P50`,value:e=>A((t?e.main.terminalNominal:e.main.terminal).p50),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p50,higherIsBetter:!0},{label:`终值 P90`,value:e=>A((t?e.main.terminalNominal:e.main.terminal).p90),numeric:e=>(t?e.main.terminalNominal:e.main.terminal).p90,higherIsBetter:!0},{label:`自由活动年数 P50`,value:e=>N(e.main.health.freeYears.p50),numeric:e=>e.main.health.freeYears.p50,higherIsBetter:!0},{label:`可达最高预算档`,value:e=>{let t=je(e.tiers);return t?ze[t]:`无`}},{label:`无法退休占比`,value:e=>j(e.scan.infeasible.share),numeric:e=>e.scan.infeasible.share,higherIsBetter:!1}];return`<div class="table-scroll compare-table-wrap">
    <table class="compare-table">
      <thead>
        <tr>
          <th scope="col">指标</th>
          ${e.map(e=>`<th scope="col">${P(e.label)}</th>`).join(``)}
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
  <p class="muted small">绿色高亮表示该指标在当前对比中更优；仅用于并排阅读，不构成建议。</p>`}function He(e,t){let{input:n,main:r,tiers:i,scan:a,nominal:o}=e,s=o?r.terminalNominal:r.terminal;return{schema:`retire-sim.export.v1`,scenario:{id:n.id??`custom`,label:n.label??`自定义情景`},seed:r.seed,engineVersion:r.meta.engineVersion,generatedAt:t.toISOString(),disclaimer:O,inputs:n,assumptions:{currency:`CNY`,valueBasis:o?`nominal`:`real`,paths:r.paths,targetSuccessRate:r.targetSuccessRate,spendTier:r.spendTier,scanPaths:a.scan.paths,scanFingerprint:a.scanFingerprint,pathFingerprint:r.pathFingerprint,note:`收益率按名义年化费前输入；feeRate 按月计提。若输入的是已计提年化，请把 feeRate 设为 0。`},result:{successRate:r.successRate,successAtTarget:r.successAtTarget,earliestRetireAge:{targetAge:a.targetAge,percentiles:a.percentiles,infeasible:a.infeasible,feasibleShare:a.feasibleShare,distribution:a.earliestAgeDistribution,successByAge:a.successByAge},terminal:s,fanChart:o?r.fanChartNominal:r.fanChart,depletion:r.depletion,health:r.health,withdrawal:r.withdrawal,budgetTiers:i},meta:r.meta}}function Ue(e,t){return`retire-sim-${(e.id??`custom`).replaceAll(/[^a-zA-Z0-9_-]/g,`-`)}-${de(t)}`}function We(e,t){Xe(new Blob([`${JSON.stringify(e,null,2)}\n`],{type:`application/json;charset=utf-8`}),t)}function Ge(e,t){e.toBlob(e=>{e&&Xe(e,t)},`image/png`)}function Ke(e,t,n){let r=1200;e.width=r,e.height=820;let i=e.getContext(`2d`);if(!i)return;let{input:a,main:o,tiers:s,scan:c,nominal:l}=t,u=l?o.terminalNominal:o.terminal;i.fillStyle=`#f8fafc`,i.fillRect(0,0,r,820);let d=i.createLinearGradient(0,0,r,180);d.addColorStop(0,`#0f766e`),d.addColorStop(1,`#115e59`),i.fillStyle=d,i.fillRect(0,0,r,150),i.fillStyle=`#ffffff`,i.font=`700 38px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`退休人生模拟器 · 结果卡片`,56,66),i.font=`400 20px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillStyle=`#d1fae5`,i.fillText(`${a.label??`自定义情景`} · 计划 ${a.planRetireAge} 岁退休 · 模拟至 ${a.endAge??95} 岁`,56,102),i.fillStyle=`#fecaca`,i.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`教育性模拟，不构成投资建议`,870,60),i.font=`400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillStyle=`#fee2e2`,i.fillText(`不接真实账户 · 不抓实时净值 · 不做自动交易`,870,88),[{label:`最早退休年龄 P50`,value:M(c.percentiles.p50),note:`可行路径 ${j(c.feasibleShare)}`},{label:`计划年龄成功率`,value:j(o.successRate),note:`${o.successCount.toLocaleString(`zh-CN`)} / ${o.paths.toLocaleString(`zh-CN`)} 路径`},{label:`${o.meta.endAge} 岁终值 P50`,value:A(u.p50,1),note:`P10 ${A(u.p10,1)}`},{label:`自由活动年数 P50`,value:N(o.health.freeYears.p50),note:`需照护路径 ${j(o.health.careShare)}`}].forEach((e,t)=>{let n=56+t*278;Je(i,n,188,254,112,16),i.fillStyle=`#ffffff`,i.fill(),i.strokeStyle=`#dbe4ee`,i.lineWidth=1,i.stroke(),i.fillStyle=`#64748b`,i.font=`400 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.label,n+18,220),i.fillStyle=`#0f172a`,i.font=`700 31px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.value,n+18,260),i.fillStyle=`#64748b`,i.font=`400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(e.note,n+18,285)}),qe(i,a,o,l,56,330,1088,270),i.fillStyle=`#0f172a`,i.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`退休生活预算档（计划年龄）`,56,646),s.forEach((e,t)=>{let n=56+t*300;Je(i,n,664,280,62,12),i.fillStyle=e.successAtTarget?`#ecfdf5`:`#f8fafc`,i.fill(),i.strokeStyle=e.successAtTarget?`#6ee7b7`:`#dbe4ee`,i.stroke(),i.fillStyle=`#334155`,i.font=`600 16px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`${e.label} · ${A(e.monthlySpendReal,0)}/月`,n+14,690),i.fillStyle=e.successAtTarget?`#047857`:`#64748b`,i.font=`400 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`成功率 ${j(e.successRate)} ${e.successAtTarget?`· 达标`:`· 未达标`}`,n+14,712)}),i.fillStyle=`#64748b`,i.font=`400 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(`生成时间 ${fe(n)} · seed ${o.seed} · engine ${o.meta.engineVersion}`,56,762),i.fillStyle=`#b45309`,i.font=`600 14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,i.fillText(O,56,790)}function qe(e,t,n,r,i,a,o,s){let c=r?n.fanChartNominal:n.fanChart;if(c.length===0)return;let l=i+64,u=i+o-16,d=a+36,f=a+s-28,p=c.map(e=>e.age),m=c.flatMap(e=>[e.p10,e.p50,e.p90]),h=Math.min(...p),g=Math.max(...p),_=Math.min(0,...m),v=Math.max(1,...m),y=(v-_)*.08||1,b=e=>l+(e-h)/Math.max(1,g-h)*(u-l),x=e=>f-(e-(_-y))/(v+y-(_-y))*(f-d);Je(e,i,a,o,s,16),e.fillStyle=`#ffffff`,e.fill(),e.strokeStyle=`#dbe4ee`,e.stroke(),e.fillStyle=`#0f172a`,e.font=`700 18px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.fillText(`资产曲线（${r?`名义值`:`今日购买力`}）`,i+20,a+26);for(let t=0;t<=4;t+=1){let n=_-y+(v+y-(_-y))*t/4,r=x(n);e.strokeStyle=`#e2e8f0`,e.lineWidth=1,e.beginPath(),e.moveTo(l,r),e.lineTo(u,r),e.stroke(),e.fillStyle=`#64748b`,e.font=`400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.textAlign=`right`,e.fillText(Ye(n),l-8,r+4),e.textAlign=`left`}let ee=g-h>40?10:g-h>20?5:2;for(let t=Math.ceil(h/ee)*ee;t<=g;t+=ee)e.fillStyle=`#64748b`,e.font=`400 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.textAlign=`center`,e.fillText(`${t}`,b(t),f+20);e.textAlign=`left`,e.beginPath(),c.forEach((t,n)=>{let r=b(t.age),i=x(t.p90);n===0?e.moveTo(r,i):e.lineTo(r,i)});for(let t=c.length-1;t>=0;--t){let n=c[t];n&&e.lineTo(b(n.age),x(n.p10))}e.closePath(),e.fillStyle=`rgba(96, 165, 250, 0.24)`,e.fill(),e.beginPath(),c.forEach((t,n)=>{let r=b(t.age),i=x(t.p50);n===0?e.moveTo(r,i):e.lineTo(r,i)}),e.strokeStyle=`#1d4ed8`,e.lineWidth=3,e.lineJoin=`round`,e.stroke(),e.strokeStyle=`#94a3b8`,e.lineWidth=1,e.beginPath(),e.moveTo(l,x(0)),e.lineTo(u,x(0)),e.stroke();let S=b(t.planRetireAge);e.strokeStyle=`#ea580c`,e.setLineDash([5,4]),e.beginPath(),e.moveTo(S,d),e.lineTo(S,f),e.stroke(),e.setLineDash([]),e.fillStyle=`#ea580c`,e.font=`600 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`,e.fillText(`退休`,S+4,d+12)}function Je(e,t,n,r,i,a){let o=Math.min(a,r/2,i/2);e.beginPath(),e.moveTo(t+o,n),e.arcTo(t+r,n,t+r,n+i,o),e.arcTo(t+r,n+i,t,n+i,o),e.arcTo(t,n+i,t,n,o),e.arcTo(t,n,t+r,n,o),e.closePath()}function Ye(e){let t=Math.abs(e);return t>=1e8?`${(e/1e8).toFixed(1)} 亿`:t>=1e4?`${(e/1e4).toFixed(0)} 万`:`${Math.round(e)}`}function Xe(e,t){let n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=t,document.body.append(r),r.click(),r.remove(),window.setTimeout(()=>URL.revokeObjectURL(n),1e3)}var Ze=`retire-sim.ui.v1`,Qe={conservative:`保守`,base:`基准`,optimistic:`乐观`};function $e(e){return JSON.parse(JSON.stringify(e))}function et(e){let t=e.events;if(!Array.isArray(t))return!1;let n=(e.endAge??95)-1,r=!1;for(let i of t){if(typeof i.age!=`number`||!Number.isFinite(i.age))continue;let t=Math.max(e.currentAge,Math.min(n,Math.round(i.age)));t!==i.age&&(i.age=t,r=!0)}return r}function tt(){return{input:w(`base`),nominal:!1,activePreset:`base`,compare:nt()}}function nt(){return[{key:`conservative`,label:Qe.conservative,input:w(`conservative`)},{key:`base`,label:Qe.base,input:w(`base`)}]}function rt(e){return{input:w(e),nominal:!1,activePreset:e,compare:nt()}}function it(){try{let e=localStorage.getItem(Ze);if(!e)return tt();let t=JSON.parse(e);if(!L(t.input))return tt();let n=t.activePreset&&S.includes(t.activePreset)?t.activePreset:null,r=t.input;return et(r),{input:r,nominal:t.nominal!==!1,activePreset:n,compare:at(t.compare)}}catch{return tt()}}function I(e){try{localStorage.setItem(Ze,JSON.stringify({version:1,input:e.input,nominal:e.nominal,activePreset:e.activePreset,compare:e.compare}))}catch{}}function at(e){if(!Array.isArray(e))return nt();let t=[];for(let n of e.slice(0,3))L(n)&&L(n.input)&&t.push({key:typeof n.key==`string`?n.key:`compare-${t.length}`,label:typeof n.label==`string`?n.label:`未命名情景`,input:n.input});return t.length>=2?t:nt()}function L(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function ot(e){if(!L(e))return null;let t=[e.inputs,e.input,e.simInput,e.scenarioInput];for(let e of t)if(L(e)&&typeof e.currentAge==`number`)return e;return typeof e.currentAge==`number`&&L(e.assets)?e:null}var st={basic:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="6.5" r="3"/><path d="M4.5 16c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke-linecap="round"/></svg>`,income:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 15V5M6 9l4-4 4 4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16.5h12" stroke-linecap="round"/></svg>`,assets:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8H10Z" stroke-linejoin="round"/><path d="M12.6 3.9A6.8 6.8 0 0 1 16.1 7.4H12.6Z" stroke-linejoin="round"/></svg>`,retire:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 15.5h14" stroke-linecap="round"/><path d="M5 15.5c0-4.2 2.2-7 6-8.4" stroke-linecap="round"/><circle cx="13.6" cy="5.4" r="1.8"/></svg>`,market:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.5 15.5V11M8 15.5V7M12.5 15.5V9M17 15.5V4.5" stroke-linecap="round"/></svg>`,pension:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3l6 2.4v4.3c0 3.4-2.4 5.9-6 7.3-3.6-1.4-6-3.9-6-7.3V5.4Z" stroke-linejoin="round"/><path d="M7.4 9.8l1.8 1.8 3.4-3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,health:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 16.5S3.5 12.7 3.5 8.2A3.4 3.4 0 0 1 10 6.4a3.4 3.4 0 0 1 6.5 1.8c0 4.5-6.5 8.3-6.5 8.3Z" stroke-linejoin="round"/></svg>`,sim:`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="3.5" width="13" height="13" rx="3"/><circle cx="7.4" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="12.6" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="12.4" r="1" fill="currentColor" stroke="none"/></svg>`},ct=[{id:`basic`,title:`基础`,subtitle:`年龄与退休计划`,open:!0},{id:`income`,title:`收入与储蓄`,subtitle:`工作期现金流`,open:!0},{id:`assets`,title:`资产分桶`,subtitle:`现金 / 固收 / 权益`,open:!0},{id:`retire`,title:`退休支出`,subtitle:`宅家档月支出`,open:!0},{id:`market`,title:`市场假设`,subtitle:`通胀、收益、波动、费率`,open:!1},{id:`pension`,title:`社保养老金`,subtitle:`月额、起领、指数化`,open:!1},{id:`health`,title:`健康与照护`,subtitle:`自由活动年数与照护成本`,open:!1},{id:`sim`,title:`模拟参数`,subtitle:`路径数、种子、目标成功率`,open:!1}],R=[{path:`currentAge`,label:`当前年龄`,min:25,max:60,step:1,unit:`岁`,group:`basic`},{path:`planRetireAge`,label:`计划退休年龄`,min:e=>e.currentAge+1,max:75,step:1,unit:`岁`,group:`basic`,hint:`结果里的“计划年龄成功率”按这个年龄计算。`},{path:`monthlyIncome`,label:`月收入（税后）`,min:5e3,max:1e5,step:1e3,unit:`元`,group:`income`},{path:`monthlySpendNow`,label:`当前月支出`,min:3e3,max:8e4,step:500,unit:`元`,group:`income`},{path:`monthlySaving`,label:`月储蓄`,min:0,max:e=>e.monthlyIncome,step:500,unit:`元`,group:`income`,hint:`工作期按这个金额入账；与「收入 − 支出」偏差 >5% 时引擎会给出提示。`},{path:`assets.cash`,label:`现金 / 货基`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`assets.bond`,label:`固收`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`assets.equity`,label:`权益`,min:0,max:1e7,step:1e4,unit:`元`,group:`assets`},{path:`monthlySpendRetireBase`,label:`退休后月支出（宅家档）`,min:3e3,max:6e4,step:500,unit:`元`,group:`retire`,hint:`周边档 ×1.4、旅居档 ×2.0；三档分别独立模拟，不做线性外推。`},{path:`inflation`,label:`年通胀率`,min:0,max:.06,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.cash.mean`,label:`现金名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.cash.vol`,label:`现金波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.bond.mean`,label:`固收名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.bond.vol`,label:`固收波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.equity.mean`,label:`权益名义年化`,min:0,max:.12,step:.001,unit:`%`,group:`market`,scale:100,digits:1},{path:`returns.equity.vol`,label:`权益波动率`,min:0,max:.3,step:.005,unit:`%`,group:`market`,scale:100,digits:1},{path:`feeRate`,label:`综合年费率`,min:0,max:.03,step:5e-4,unit:`%`,group:`market`,scale:100,digits:2,hint:`收益率按费前口径输入；若引用已计提年化，请把费率设为 0，避免二次扣费。`},{path:`pension.monthly`,label:`养老金月额`,min:0,max:3e4,step:100,unit:`元`,group:`pension`},{path:`pension.startAge`,label:`起领年龄`,min:50,max:70,step:1,unit:`岁`,group:`pension`},{path:`pension.indexation`,label:`指数化系数`,min:0,max:1.5,step:.1,unit:`倍`,group:`pension`,digits:1},{path:`health.healthyLifeEndMean`,label:`自由活动终点均值`,min:60,max:95,step:1,unit:`岁`,group:`health`},{path:`health.healthyLifeEndSd`,label:`自由活动终点标准差`,min:2,max:12,step:1,unit:`岁`,group:`health`},{path:`health.lifestyleAdjustYears`,label:`生活方式修正`,min:-10,max:10,step:1,unit:`年`,group:`health`},{path:`health.careProbability`,label:`终身需照护概率`,min:0,max:1,step:.05,unit:`%`,group:`health`,scale:100,digits:0},{path:`health.careYearsMean`,label:`条件照护年数均值`,min:0,max:20,step:.5,unit:`年`,group:`health`,digits:1},{path:`health.careYearsSd`,label:`条件照护年数标准差`,min:0,max:10,step:.5,unit:`年`,group:`health`,digits:1},{path:`health.careAnnualCost`,label:`照护年成本`,min:0,max:2e5,step:5e3,unit:`元`,group:`health`},{path:`health.medicalInflation`,label:`医疗 / 照护通胀`,min:0,max:.1,step:.001,unit:`%`,group:`health`,scale:100,digits:1},{path:`mc.paths`,label:`蒙特卡洛路径数`,min:1e3,max:2e4,step:1e3,unit:`条`,group:`sim`},{path:`targetSuccessRate`,label:`目标成功率`,min:.7,max:.95,step:.01,unit:`%`,group:`sim`,scale:100,digits:0,hint:`用于判断“最早达标年龄”和可达预算档。`}];function lt(e,t,n){let r=t.input,i=w(t.activePreset??`base`),a=x(r.assets),o=ct.map(e=>{let t=R.filter(t=>t.group===e.id),n=e.id===`assets`?`<div class="asset-summary">
            <span>合计 <strong data-asset-total>${A(a)}</strong></span>
            <span data-asset-mix>${bt(r,a)}</span>
          </div>`:``;return`<details class="field-group" ${e.open?`open`:``}>
      <summary>
        <span class="group-heading">
          <span class="group-icon" aria-hidden="true">${st[e.id]}</span>
          <span class="group-title">${e.title}</span>
        </span>
        <span class="group-subtitle">${e.subtitle}</span>
      </summary>
      <div class="field-list">
        ${t.map(e=>ut(e,r,i)).join(``)}
        ${n}
        ${e.id===`sim`?dt(r):``}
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
      ${[`conservative`,`base`,`optimistic`].map(e=>`<button type="button" class="chip ${t.activePreset===e?`is-active`:``}" data-preset="${e}">
              ${e===`conservative`?`保守`:e===`base`?`基准`:`乐观`}
              <small>${w(e).planRetireAge} 岁退休</small>
            </button>`).join(``)}
      <span class="chip chip--muted">${t.activePreset?`已载入预设`:`自定义`}</span>
    </div>
    ${o}
    ${ft(r)}
    <div class="panel-footer-actions">
      <button type="button" class="btn btn-primary" data-action="simulate">重新模拟</button>
      <span class="muted small">修改参数后会自动重新模拟（防抖 250ms）。</span>
    </div>
  `,pt(e,t,i,n)}function ut(e,t,n){let r=_t(t,e.path),i=e.scale??1,a=e.digits??0,o=z(e.min,t),s=z(e.max,t),c=B(r*i,a),l=B(o*i,a),u=B(s*i,a),d=B(e.step*i,a),f=B(_t(n,e.path)*i,e.digits??0),p=`field-${e.path.replaceAll(`.`,`-`)}`;return`<div class="field" data-field="${e.path}">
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
  </div>`}function dt(e){return`<div class="field field--plain" data-field="mc.seed">
    <div class="field-head">
      <label for="field-mc-seed">随机种子</label>
      <span class="field-value">
        <input id="field-mc-seed" type="number" inputmode="numeric" step="1" value="${e.mc?.seed??20261208}"
          data-path="mc.seed" data-role="number" data-scale="1" data-digits="0" />
        <button type="button" class="icon-btn" title="恢复默认" data-role="reset" data-path="mc.seed" data-default="20261208">↺</button>
      </span>
    </div>
    <p class="field-hint">同输入 + 同种子 ⇒ 结果可复现。默认 20261208。</p>
  </div>`}function ft(e){let t=e.events??[];return`<details class="field-group" open>
    <summary><span class="group-title">大事件</span><span class="group-subtitle">按年龄年初一次性计入</span></summary>
    <div class="events">
      ${t.length===0?`<p class="muted small">暂无大事件。负数为支出，正数为收入。</p>`:t.map((t,n)=>`<div class="event-row" data-event-index="${n}">
                  <label>年龄<input type="number" min="${e.currentAge}" max="${(e.endAge??95)-1}" step="1" value="${t.age}" data-event-field="age" data-event-index="${n}" /></label>
                  <label>金额<input type="number" step="10000" value="${t.amount}" data-event-field="amount" data-event-index="${n}" /></label>
                  <label class="event-label">说明<input type="text" maxlength="24" value="${P(t.label)}" data-event-field="label" data-event-index="${n}" /></label>
                  <button type="button" class="icon-btn" title="删除事件" data-event-remove="${n}">✕</button>
                </div>`).join(``)}
      <button type="button" class="btn btn-ghost" data-action="add-event">+ 添加事件</button>
    </div>
  </details>`}function pt(e,t,n,r){e.querySelectorAll(`input[data-role="range"], input[data-role="number"]`).forEach(n=>{let i=n.dataset.path;i&&(n.dataset.role,n.addEventListener(`input`,()=>{let a=Number(n.dataset.scale??`1`),o=Number(n.value);if(!Number.isFinite(o))return;let s=R.find(e=>e.path===i),c=s?z(s.min,t.input):-1/0,l=s?z(s.max,t.input):1/0,u=F(o/a,c,l);vt(t.input,i,u),gt(e,i,u,s,t.input),mt(e,t.input),r.onChange()}),n.addEventListener(`blur`,()=>{let a=Number(n.dataset.scale??`1`),o=R.find(e=>e.path===i),s=o?z(o.min,t.input):-1/0,c=o?z(o.max,t.input):1/0,l=_t(t.input,i),u=F(Number(n.value)/a,s,c);vt(t.input,i,u),gt(e,i,u,o,t.input),mt(e,t.input),u!==l&&r.onChange()}))}),e.querySelectorAll(`button[data-role="reset"]`).forEach(i=>{i.addEventListener(`click`,()=>{let a=i.dataset.path;if(!a)return;let o=R.find(e=>e.path===a),s=_t(n,a);vt(t.input,a,s),gt(e,a,s,o,t.input),mt(e,t.input),r.onChange()})}),e.querySelectorAll(`[data-preset]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.preset;t&&r.onPreset(t)})}),e.querySelectorAll(`[data-action]`).forEach(e=>{e.addEventListener(`click`,()=>{switch(e.dataset.action){case`reset`:r.onReset();break;case`import`:r.onImport();break;case`simulate`:r.onChange();break;case`add-event`:yt(t.input),r.onRerender(),r.onChange()}})}),e.querySelectorAll(`[data-event-remove]`).forEach(e=>{e.addEventListener(`click`,()=>{let n=Number(e.dataset.eventRemove);Array.isArray(t.input.events)&&(t.input.events.splice(n,1),r.onRerender(),r.onChange())})}),e.querySelectorAll(`[data-event-field]`).forEach(e=>{e.addEventListener(`input`,()=>{let n=Number(e.dataset.eventIndex),i=e.dataset.eventField,a=(t.input.events??[])[n];if(i&&a){if(i===`label`)a.label=e.value;else{let n=Number(e.value);Number.isFinite(n)&&(i===`age`?a.age=F(Math.round(n),t.input.currentAge,(t.input.endAge??95)-1):a.amount=n)}r.onChange()}})}),mt(e,t.input)}function mt(e,t){t.planRetireAge=F(t.planRetireAge,t.currentAge+1,75),t.monthlySaving=F(t.monthlySaving,0,t.monthlyIncome),et(t)&&ht(e,t);let n=x(t.assets),r=e.querySelector(`[data-asset-total]`);r&&(r.textContent=A(n));let i=e.querySelector(`[data-asset-mix]`);i&&(i.textContent=bt(t,n));let a=R.find(e=>e.path===`monthlySaving`);a&&gt(e,`monthlySaving`,t.monthlySaving,a,t);let o=R.find(e=>e.path===`planRetireAge`);o&&gt(e,`planRetireAge`,t.planRetireAge,o,t)}function ht(e,t){e.querySelectorAll(`input[data-event-field="age"]`).forEach(e=>{let n=Number(e.dataset.eventIndex),r=t.events?.[n];r&&document.activeElement!==e&&(e.min=String(t.currentAge),e.max=String((t.endAge??95)-1),e.value=String(r.age))})}function gt(e,t,n,r,i){let a=r?.digits??0,o=r?.scale??1,s=B(n*o,a),c=r?z(r.min,i):void 0,l=r?z(r.max,i):void 0;e.querySelectorAll(`input[data-path="${xt(t)}"]`).forEach(e=>{(e.dataset.role===`number`||e.dataset.role===`range`)&&(c!==void 0&&l!==void 0&&(e.min=String(B(c*o,a)),e.max=String(B(l*o,a))),(document.activeElement!==e||e.dataset.role===`range`)&&(e.value=String(s)))})}function z(e,t){return typeof e==`function`?e(t):e}function _t(e,t){let n=e;for(let e of t.split(`.`)){if(typeof n!=`object`||!n)return 0;n=n[e]}return typeof n==`number`?n:0}function vt(e,t,n){let r=t.split(`.`),i=e;for(let e=0;e<r.length-1;e+=1){let t=r[e];if(!t)return;let n=i[t];typeof n==`object`&&n||(i[t]={}),i=i[t]}let a=r[r.length-1];a&&(i[a]=n)}function yt(e){let t=e.events??[],n=Math.min(e.planRetireAge,(e.endAge??95)-1);t.push({age:n,amount:-1e5,label:`新事件`,kind:`other`}),e.events=t}function bt(e,t){return t<=0?`现金 0% · 固收 0% · 权益 0%`:`现金 ${j(e.assets.cash/t,0)} · 固收 ${j(e.assets.bond/t,0)} · 权益 ${j(e.assets.equity/t,0)}`}function B(e,t){let n=10**t,r=Math.round(e*n)/n;return Object.is(r,-0)?0:r}function xt(e){return e.replaceAll(`"`,`\\"`)}var St=document.querySelector(`#app`);if(!St)throw Error(`缺少 #app 挂载点`);var V=it(),H={status:`idle`,message:`等待模拟…`},U={status:`idle`,bundles:[],message:`尚未运行对比`},Ct=0,wt=0,W=null,G=null,K=null,Tt=new Date,Et=null;St.innerHTML=`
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
        <span class="global-status" id="global-status">准备中…</span>
        <label class="toggle">
          <input type="checkbox" id="nominal-toggle" />
          <span>名义值</span>
        </label>
        <button type="button" class="btn btn-ghost" id="install-btn" hidden>安装到桌面</button>
      </div>
    </div>
    <div class="disclaimer-bar">
      <strong>${k}</strong>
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
      <p><strong>${k}</strong>。${O.replace(k,``).replace(/^。/,``)}</p>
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
`;var Dt=$(`#input-panel`),Ot=$(`#results-panel`),kt=$(`#compare-section`),At=$(`#export-section`),jt=$(`#sticky-kpi`),q=$(`#global-status`),Mt=$(`#nominal-toggle`),Nt=$(`#import-file`),Pt=$(`#install-btn`),Ft=$(`#toast`);Mt.checked=V.nominal,It(),J(),Y(),Wt(),X(),zt(),Mt.addEventListener(`change`,()=>{V.nominal=Mt.checked,I(V),J(),Y(),Wt(),X()}),Pt.addEventListener(`click`,async()=>{Et&&=(await Et.prompt(),(await Et.userChoice).outcome===`accepted`&&(Pt.hidden=!0),null)}),window.addEventListener(`beforeinstallprompt`,e=>{e.preventDefault(),Et=e,Pt.hidden=!1}),window.addEventListener(`appinstalled`,()=>{Pt.hidden=!0}),Nt.addEventListener(`change`,async()=>{let e=Nt.files?.[0];if(Nt.value=``,e)try{let t=await e.text(),n=ot(JSON.parse(t));if(!n)throw Error(`没有找到可识别的 SimInput（需要 currentAge / assets / returns 等字段）`);f(n);let r=Jt(n);V.input=n,V.activePreset=r,V.nominal=!r&&V.nominal,Mt.checked=V.nominal,U={status:`idle`,bundles:[],message:`尚未运行对比`},I(V),It(),Y(),Wt(),Q(`已导入场景并开始重新模拟`),zt()}catch(e){Q(`导入失败：${e instanceof Error?e.message:String(e)}`,!0)}}),Yt();function It(){lt(Dt,V,{onChange:Lt,onRerender:It,onReset:()=>{V=tt(),Mt.checked=V.nominal,U={status:`idle`,bundles:[],message:`尚未运行对比`},I(V),It(),Y(),zt()},onImport:()=>Nt.click(),onPreset:e=>{V=rt(e),Mt.checked=V.nominal,U={status:`idle`,bundles:[],message:`尚未运行对比`},I(V),It(),Y(),zt()}})}function Lt(){V.activePreset&&(V.activePreset=null),V.input.id=`custom`,V.input.label=`自定义情景`,I(V),V.compare.some(e=>e.key===`current`)&&(V.compare=V.compare.map(e=>e.key===`current`?{key:`current`,label:`当前自定义`,input:$e(V.input)}:e),I(V),U={status:`idle`,bundles:U.bundles.filter(e=>e.key!==`current`),message:`当前情景已变化，请刷新对比`},Y()),Rt()}function Rt(){K!==null&&window.clearTimeout(K),K=window.setTimeout(()=>{K=null,zt()},250)}function zt(){K!==null&&(window.clearTimeout(K),K=null);try{f(V.input)}catch(e){H={status:`error`,message:`输入校验失败`,error:`${e instanceof n?`${e.field}：`:``}${e instanceof Error?e.message:String(e)}`},J(),Wt(),X(),Z();return}W?.terminate();let e=++Ct,t=Vt(V.input,`current`),r=new Worker(new URL(new URL(`simWorker-Dd5KKJ4t.js`,import.meta.url).href,``+import.meta.url),{type:`module`});W=r,H={status:`running`,message:`正在运行主场景蒙特卡洛…`},Tt=new Date,J(),Wt(),X(),Z(),r.addEventListener(`message`,t=>{let n=t.data;if(n.id===e)switch(n.type){case`progress`:H={...H,status:H.main?`partial`:`running`,message:n.message},J(),Z();break;case`main`:H={...H,status:`partial`,main:n.result,message:`主结果已出，正在计算预算档与最早退休年龄…`},J(),X(),Z();break;case`tiers`:H={...H,tiers:n.tiers,message:`三档预算已出，正在扫描最早退休年龄…`},J();break;case`scan`:H={...H,scan:n.scan,message:`最早退休年龄扫描完成，正在收尾…`},J(),X();break;case`done`:H={...H,status:`ready`,message:`模拟完成`},J(),X(),Wt(),Z(),Ht(),r.terminate(),W===r&&(W=null);break;case`error`:H={...H,status:`error`,message:`模拟失败`,error:n.message},J(),Z(),r.terminate(),W===r&&(W=null)}}),r.addEventListener(`error`,t=>{e===Ct&&(H={...H,status:`error`,message:`模拟失败`,error:t.message||`Web Worker 运行失败`},J(),Z())}),r.postMessage({id:e,kind:`current`,input:V.input,options:t})}function Bt(){let e=V.compare;if(e.length<2){U={...U,status:`error`,error:`至少选择 2 个情景`},Y();return}for(let t of e)try{f(t.input)}catch(e){U={...U,status:`error`,error:`${t.label} 输入无效：${e instanceof Error?e.message:String(e)}`},Y();return}G?.terminate();let t=++wt,n=new Worker(new URL(new URL(`simWorker-Dd5KKJ4t.js`,import.meta.url).href,``+import.meta.url),{type:`module`});G=n;let r=Vt(e[0]?.input??V.input,`compare`);U={status:`running`,bundles:[],message:`正在计算对比情景…`},Y(),n.addEventListener(`message`,e=>{let r=e.data;if(r.id===t){if(r.type===`progress`)U={...U,message:r.message},Y();else if(r.type===`compareScenario`){let e=[...U.bundles.filter(e=>e.key!==r.bundle.key),r.bundle];U={...U,bundles:e},Y()}else r.type===`done`?(U={...U,status:`ready`,message:`对比完成`},Y(),n.terminate(),G===n&&(G=null)):r.type===`error`&&(U={...U,status:`error`,error:r.message},Y(),n.terminate(),G===n&&(G=null))}}),n.addEventListener(`error`,e=>{t===wt&&(U={...U,status:`error`,error:e.message||`对比计算失败`},Y())}),n.postMessage({id:t,kind:`compare`,scenarios:e.map(e=>({key:e.key,label:e.label,input:e.input})),options:r})}function Vt(e,t){let n=Math.max(1e3,Math.min(2e4,e.mc?.paths??1e4)),r=t===`current`?n:Math.min(n,3e3);return{seed:e.mc?.seed,paths:r,tierPaths:r,scanPaths:Math.min(r,t===`current`?2e3:600),targetSuccessRate:e.targetSuccessRate,spendTier:`home`,scanFrom:t===`current`?e.currentAge:void 0,scanTo:t===`current`?Math.min((e.endAge??95)-1,e.planRetireAge+20):void 0,scanStep:1}}function Ht(){U.status===`idle`&&V.compare.length>=2&&Bt()}function J(){ke(Ot,V.input,H,V.nominal)}function Y(){Be(kt,V.compare,U,V.nominal,{onRefresh:Bt,onAddCurrent:Ut,onRemove:e=>{V.compare.length<=2?Q(`至少保留 2 个情景`):(V.compare=V.compare.filter(t=>t.key!==e),U.bundles=U.bundles.filter(t=>t.key!==e),U={...U,status:U.bundles.length>=2?`ready`:`idle`},I(V),Y())}})}function Ut(){if(!H.main||!H.scan||!H.tiers){Q(`当前模拟尚未完成`);return}let e={key:`current`,label:`当前自定义`,input:$e(V.input)},t=V.compare.findIndex(e=>e.key===`current`);if(t>=0)V.compare[t]=e;else if(V.compare.length<3)V.compare.push(e);else{Q(`最多对比 3 个情景，请先移除一个`);return}I(V),Y(),Bt()}function Wt(){let e=Kt();if(!e){At.innerHTML=`
      <div class="panel-heading">
        <div><h2>导出</h2><p class="muted">主结果、预算档与最早退休年龄扫描完成后即可导出。</p></div>
      </div>
      <div class="export-placeholder">
        <p>正在等待完整结果…</p>
        <button type="button" class="btn btn-ghost" data-export-action="import">导入 JSON</button>
      </div>
      <p class="inline-disclaimer">${O}</p>
    `,Gt(null);return}At.innerHTML=`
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
    <p class="muted small">文件名：${P(Ue(V.input,Tt))}.json / .png</p>
    <p class="inline-disclaimer">${O}</p>
  `;let t=At.querySelector(`#export-card`);t&&Ke(t,e,Tt),Gt(e)}function Gt(e){At.querySelectorAll(`[data-export-action]`).forEach(t=>{t.addEventListener(`click`,()=>{let n=t.dataset.exportAction;if(n===`import`){Nt.click();return}if(!e)return;let r=Ue(V.input,Tt);if(n===`json`&&(We(He(e,Tt),`${r}.json`),Q(`已导出 JSON`)),n===`png`){let e=At.querySelector(`#export-card`);e&&(Ge(e,`${r}.png`),Q(`已导出 PNG 卡片`))}})})}function Kt(){return H.status!==`ready`||!H.main||!H.tiers||!H.scan?null:{input:V.input,main:H.main,tiers:H.tiers,scan:H.scan,nominal:V.nominal}}function X(){let e=Ae(H,V.nominal);jt.querySelectorAll(`[data-sticky]`).forEach(t=>{let n=t.dataset.sticky;n&&n!==`ready`&&(t.textContent=String(e[n]))}),jt.classList.toggle(`is-ready`,e.ready)}function Z(){H.status===`running`||H.status===`partial`?(q.textContent=H.message,q.dataset.state=`running`):H.status===`error`?(q.textContent=H.error??`模拟失败`,q.dataset.state=`error`):H.status===`ready`?(q.textContent=`完成 · ${j(H.main?.successRate)} 成功率 · ${M(H.scan?.percentiles.p50??null)} 最早退休 P50`,q.dataset.state=`ready`):(q.textContent=`准备中…`,q.dataset.state=`idle`)}var qt=null;function Q(e,t=!1){Ft.textContent=e,Ft.classList.toggle(`is-error`,t),Ft.classList.add(`is-visible`),qt!==null&&window.clearTimeout(qt),qt=window.setTimeout(()=>{Ft.classList.remove(`is-visible`)},3200)}function Jt(e){return S.includes(e.id)?e.id:null}function $(e){let t=document.querySelector(e);if(!t)throw Error(`缺少页面元素：${e}`);return t}function Yt(){`serviceWorker`in navigator&&window.addEventListener(`load`,()=>{let e=new URL(`sw.js`,document.baseURI);navigator.serviceWorker.register(e,{scope:`./`}).catch(()=>{})})}