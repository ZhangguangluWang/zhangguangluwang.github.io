'use strict';
const $ = id => document.getElementById(id);
const cases = ['matching','investment','pricing'];
const defaults = [[85],[70,120000],[100,1.5,55]];
const state = defaults.map(d => d.slice());
let zh = new URLSearchParams(location.search).get('lang') === 'zh';
let active = 0;
const t = (en,cn) => zh ? cn : en;
const fmt = v => Math.round(v).toLocaleString('en-US');
const usd = v => (v < -0.5 ? '−' : '') + '$' + fmt(Math.abs(v));
const pct = v => Number(v.toFixed(2)) + '%';
const short = v => Math.abs(v) < 1000 ? usd(v) : (v<0?'−':'')+'$'+Number((Math.abs(v)/1000).toFixed(1))+'k';
const blue='#244dce', green='#08765d', rust='#b8461c', faint='#56666a', line='#d6ddde';
const path = (points, stroke, width=1, attrs='') => '<path d="M'+points.map(p=>p.map(n=>n.toFixed(2)).join(',')).join('L')+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" '+attrs+'/>';
const dot = (x,y,r,fill,opts='') => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+opts+'/>';
const label = (x,y,s,anchor='middle',color=faint,size=13) => '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+color+'" font-size="'+size+'">'+s+'</text>';
const svg = (title,body) => '<svg role="img" aria-label="'+title+'" viewBox="0 0 540 205" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
const key = (s,color,shape='') => '<span><i class="'+shape+'" style="--color:'+color+'"></i>'+s+'</span>';
const metric = (name,value,cls='') => '<dl class="'+cls+'"><dt>'+name+'</dt><dd>'+value+'</dd></dl>';

// Decorative response surface projected onto the page.
function drawCover(){
 const project=(a,b,z)=>[232+132*a-91*b,141+30*a+41*b-z];
 const point=(a,b)=>project(a,b,102*Math.exp(-2.6*(a+.2)**2-3.1*(b+.15)**2)+38*Math.exp(-6*(a-.9)**2-2*(b-.62)**2)-14*Math.sin(4*a+2*b));
 const lines=[];
 const grid=n=>Array.from({length:n+1},(_,i)=>2*i/n-1);
 const u=grid(58),v=grid(24);
 for(const k of grid(8)){
  lines.push(path([project(k,-1,-12),project(k,1,-12)],'#ced9ed',.9));
  lines.push(path([project(-1,k,-12),project(1,k,-12)],'#ced9ed',.9));
 }
 for(let j=1;j<v.length;j++){
  const back=u.map(i=>point(i,v[j-1])),front=u.map(i=>point(i,v[j]));
  const poly=back.concat(front.slice().reverse()).map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
  lines.push('<polygon points="'+poly+'" fill="'+(j%6===0?'#b3c9ff':'#e3ebff')+'" opacity=".91"/>');
  for(let k=0;k<u.length;k+=2)lines.push(path([back[k],front[k]],'#5d83df',.8));
  lines.push(path(front,blue,j%6===0?1.7:1.05));
 }
 for(const [a,b] of [[-.26,-.08],[.45,.52],[-.74,.52],[.6,-.78]]){
  const [x,y]=point(a,b);
  lines.push(path([[x,y],[x,project(a,b,-12)[1]]],blue,1.3,'stroke-dasharray="3 4"'),dot(x,y,5.8,'#fa7846','stroke="#fff" stroke-width="2"'));
 }
 $('cover').innerHTML=lines.join('');
}
function settings(){
 return [
  {q:t('Which customer pairs should go to review?','哪些客户记录需要人工复核？'),
   context:t('Sixteen record pairs have a preset similarity score and a known answer. Pairs at or above the cutoff merge automatically. The rest go to review.','16 对虚构记录各有预设相似度分数和已知标签。达到门槛时自动合并，其余交给人工复核。'),
   controls:[[t('Match threshold','匹配门槛'),50,100,1,String]],
   method:[
    t('The score is a similarity measure. Precision divides correct automatic merges by all automatic merges. If none merge, precision is undefined.','分数表示相似程度。自动合并的准确比例等于正确合并数除以所有自动合并数。没有自动合并时该比例无定义。'),
    t('At 85, seven of eight automatic merges are correct. At 90, all six are correct. Two extra pairs go to review. This tiny sample cannot establish production accuracy.','门槛为 85 时，自动合并的 8 对中有 7 对正确。提高到 90 后，6 对全部正确，多复核 2 对。这个小样本无法证明真实系统的准确率。'),
    t('I developed matching logic in a Jupyter Notebook and handed it to the science team. They owned integration and downstream review. This separate demo illustrates the threshold decision only.','此前我在 Jupyter Notebook 中开发匹配逻辑并交给科学家团队。我的职责止于交付。这个独立演示只展示门槛取舍，后续平台集成和复核不在我的职责内。')
   ]},
  {q:t('Will a new system pay for itself in year one?','新系统第一年能收回成本吗？'),
   context:t('Full adoption could save $180,000 a year. Vary adoption and cost to see how often savings cover the investment across 10,000 trials.','假设全面采用每年可节约 18 万美元。调整采用率和成本，观察 10,000 次模拟中能回本的比例。'),
   controls:[[t('Adoption','采用率'),0,100,1,pct],[t('First-year cost','首年成本'),0,250000,1000,usd]],
   method:[
    t('Net benefit is $180,000 times adoption times an uncertain multiplier, less first-year cost. The triangular multiplier ranges from 0.5 to 1.5 with a peak at 1.','净收益等于 18 万美元乘以采用率和不确定系数，再减去首年成本。系数采用三角分布，最低 0.5，最高 1.5，众数为 1。'),
    t('A fixed seed keeps the same 10,000 draws across scenarios. At 70% adoption and $120,000 cost, the simulation gives 59.25% break-even versus 59.07% analytically.','各情景复用固定种子生成的 10,000 次抽样。采用率 70%、成本 12 万美元时，模拟回本率为 59.25%，理论值为 59.07%。'),
    t('Adoption and costs are fixed within a run. Savings uncertainty is illustrative. A real decision would require evidence on uptake, rollout timing, recurring costs and correlated risks.','单次情景内采用率和成本固定，节省额的分布是假设。实际决策仍需核实使用率、推广节奏、持续费用和风险相关性。')
   ]},
  {q:t('Should we price for revenue or contribution?','按销售额定价，还是按贡献利润定价？'),
   context:t('At $100, the model assumes 1,000 units of demand. See how the best price changes when each sale carries a variable cost.','假设单价 100 美元时需求量为 1,000 件。调整单位变动成本，比较销售额和贡献利润分别在哪个价格达到最高。'),
   controls:[[t('Selling price','单价'),60,150,1,usd],[t('Demand sensitivity','需求敏感度'),.5,3,.1,v=>v.toFixed(1)],[t('Variable cost per unit','单位变动成本'),0,100,1,usd]],
   method:[
    t('A sensitivity of 1.5 means a 10% increase from the $100 base cuts demand by 15%. Volume is bounded between 0 and 1,300. Contribution equals price less unit cost, times volume.','敏感度 1.5 表示在基准价 100 美元的基础上提价 10%，需求量下降 15%。销量限制在 0 至 1,300 件。贡献利润等于单价减单位变动成本，再乘以销量。'),
    t('The model evaluates every whole-dollar price from $60 through $150. Ties go to the lower price. At the default costs, revenue peaks at $83 and contribution at $111.','逐一测试 60 至 150 美元之间的所有整数价格。并列时选较低价。默认假设下销售额在 83 美元处最高，贡献利润在 111 美元处最高。'),
    t('The demand curve is assumed. Test it with a controlled price experiment or historical data before changing prices. Contribution excludes fixed costs.','需求曲线为假设。实际调价前应通过受控实验或历史数据检验。贡献利润未扣除固定成本。')
   ]}
 ][active];
}
function paintMatching([cutoff]){
 const r=Models.matching(cutoff), x=v=>30+(v-50)*9.6;
 let body='<rect x="'+x(cutoff)+'" y="15" width="'+(510-x(cutoff))+'" height="156" fill="#edf3ff" rx="3"/>';
 for(let k=50;k<=100;k+=10)body+=path([[x(k),18],[x(k),172]],line)+label(x(k),193,k);
 for(const [score,same] of Models.pairs){
  const accepted=score>=cutoff;
  const color=accepted?(same?blue:rust):'#9ba8aa';
  const y=same?68:132;
  body+=path([[x(score),y+7],[x(score),170]],color,1.2,'opacity=".5"');
  body+=same||!accepted?dot(x(score),y,5.3,color):'<rect x="'+(x(score)-5.6)+'" y="'+(y-5.6)+'" width="11.2" height="11.2" rx="1.4" fill="'+color+'"/>';
 }
 body+=path([[x(cutoff),12],[x(cutoff),172]],blue,2,'stroke-dasharray="4 4"')+label(x(cutoff)+(cutoff>87?-7:7),33,t('Cutoff ','门槛 ')+cutoff,cutoff>87?'end':'start',blue,14);
 const prec=r.precision===null?t('No automatic merges. Precision is undefined.','没有自动合并，准确比例无定义。'):
 t(r.correct+' of '+r.accepted+' automatic merges are correct ('+pct(100*r.precision)+').',r.accepted+' 对自动合并中有 '+r.correct+' 对正确（'+pct(100*r.precision)+'）。');
 return {
  metrics:metric(t('Auto-merged','自动合并'),r.accepted)+metric(t('Wrong merges','误合并'),r.errors,r.errors?'risk':'')+metric(t('To review','待复核'),r.review),
  graphic:svg(t('Similarity scores by true match status. Selected cutoff ','真实标签与相似度分数，门槛 ')+cutoff,body),
  legend:key(t('Correct merge','正确合并'),blue)+key(t('Wrong merge','误合并'),rust,'square')+key(t('Review','待复核'),'#9ba8aa')+key(t('Threshold','门槛'),blue,'dash'),
  reading:prec+' '+t('Moving from 85 to 90 prevents one error at the cost of two more reviews.','从 85 提到 90 能避免一次误合并，代价是多复核两对。'),
  action:cutoff===90?t('Compare with 85','对比门槛 85'):t('Test a cutoff of 90','试算门槛 90'),next:[cutoff===90?85:90]
 };
}
function paintInvestment([adoption,cost]){
 const s=Models.simulation(adoption,cost), bins=s.bins, max=Math.max(...bins.map(b=>b.count));
 let body=[45,105,164].map(y=>path([[18,y],[522,y]],line)).join('');
 const lo=bins[0].lo,hi=bins.at(-1).hi;
 bins.forEach(({lo:a,hi:b,count},i)=>{
  const h=128*count/max;
  body+='<rect x="'+(19+15.75*i)+'" y="'+(164-h)+'" width="13" height="'+h+'" rx="1.6" fill="'+((a+b)/2<0?rust:blue)+'"/>';
 });
 if(lo<=0&&hi>=0){
  const z=18+504*(0-lo)/(hi-lo);
  body+=path([[z,28],[z,167]],'#263c47',1.6,'stroke-dasharray="5 4"')+label(z,17,'$0','middle','#263c47');
 }
 body+=label(18,191,usd(lo),'start')+label(522,191,usd(hi),'end')+label(270,191,t('Year-one net benefit','首年净收益'));
 return {
  metrics:metric(t('Break-even chance','回本概率'),pct(s.chance))+metric(t('P10 net','净收益 P10'),short(s.p10))+metric(t('P90 net','净收益 P90'),short(s.p90)),
  graphic:svg(t('Histogram of net benefits for 10,000 simulated outcomes','一万次模拟的净收益分布'),body),
  legend:key(t('Negative bin center','组中点为负'),rust,'square')+key(t('Nonnegative bin center','组中点非负'),blue,'square'),
  reading:t('The median net benefit is '+usd(s.p50)+'. In '+fmt(Math.round(s.chance*100))+' of 10,000 trials, savings cover the full first-year cost.','净收益中位数为 '+usd(s.p50)+'。10,000 次模拟中，有 '+fmt(s.chance*100)+' 次的节省额足以覆盖首年成本。'),
  action:adoption===85?t('Compare 70% adoption','对比采用率 70%'):t('Test 85% adoption','试算采用率 85%'),next:[adoption===85?70:85,cost]
 };
}
function paintPricing([price,sensitivity,cost]){
 const p=Models.pricing(price,sensitivity,cost);
 const low=Math.min(0,...p.curve.map(d=>d.contribution)),high=Math.max(...p.curve.map(d=>d.revenue));
 const x=v=>60+450*(v-60)/90, y=v=>164-142*(v-low)/(high-low);
 let body='';
 for(const k of [...new Set([low,0,high])])body+=path([[60,y(k)],[510,y(k)]],line)+label(52,y(k)+5,short(k),'end');
 for(let k=60;k<=150;k+=15)body+=label(x(k),192,usd(k));
 for(const [key,color] of [['revenue',green],['contribution',blue]]){
  body+=path(p.curve.map(q=>[x(q.price),y(q[key])]),color,3);
  const top=key==='revenue'?p.bestRevenuePrice:p.bestPrice;
  body+=dot(x(top),y(p.curve[top-60][key]),5.4,'#fff','stroke="'+color+'" stroke-width="2.7"');
 }
 body+=path([[x(price),9],[x(price),167]],'#24374a',1.55,'stroke-dasharray="5 4"')+dot(x(price),y(p.contribution),4.3,'#24374a');
 const go=price===p.bestPrice?p.bestRevenuePrice:p.bestPrice, improvement=p.bestContribution-p.contribution;
 return {
  metrics:metric(t('Contribution','贡献利润'),usd(p.contribution))+metric(t('Revenue','销售额'),usd(p.revenue))+metric(t('Units sold','预计销量'),fmt(p.volume)),
  graphic:svg(t('Revenue and contribution for prices from 60 to 150 dollars','单价 60 至 150 美元时的收入及贡献利润曲线'),body),
  legend:key(t('Contribution','贡献利润'),blue)+key(t('Revenue','销售额'),green)+key(t('Current price','当前价格'),'#24374a','dash'),
  reading:t('Revenue peaks at '+usd(p.bestRevenuePrice)+'. Contribution peaks at '+usd(p.bestPrice)+', '+(improvement>.005?usd(improvement)+' above the current contribution.':'matching your current contribution.'),'销售额在 '+usd(p.bestRevenuePrice)+' 时最高。贡献利润在 '+usd(p.bestPrice)+' 时最高，'+(improvement>.005?'比当前方案多 '+usd(improvement)+'。':'与当前方案持平。')),
  action:go===price?t('Compare a $100 price','对比 100 美元定价'):t('Try '+usd(go)+' per unit','试算单价 '+usd(go)),next:[go===price?100:go,sensitivity,cost]
 };
}
function update(){
 const fieldset=settings().controls, values=state[active];
 fieldset.forEach(([,min,max,,display],i)=>{
  const input=$('slider'+i);
  input.style.setProperty('--fill',(values[i]-min)/(max-min)*100+'%');
  input.setAttribute('aria-valuetext',display(values[i]));
  $('amount'+i).value=display(values[i]);
 });
 const view=[paintMatching,paintInvestment,paintPricing][active](values);
 for(const id of ['metrics','graphic','legend','reading'])$(id).innerHTML=view[id];
 $('try').textContent=view.action+' →';
 $('try').onclick=()=>setValues(view.next);
}
function setValues(values){
 state[active]=values.slice();
 values.forEach((v,i)=>$('slider'+i).value=String(v));
 update();
}
function render(){
 const s=settings();
 document.documentElement.lang=t('en','zh-CN');
 document.title=t('Lulu Wang · Strategy & Analytics','Lulu Wang · 商业策略与数据分析');
 document.querySelectorAll('[data-en]').forEach(el=>el.textContent=zh?el.dataset.zh:el.dataset.en);
 $('lang').textContent=t('中文','EN');
 $('lang').setAttribute('aria-label',t('切换到中文','Switch to English'));
 cases.forEach((name,i)=>$(name).setAttribute('aria-current',String(i===active)));
 $('question').textContent=s.q;
 $('context').textContent=s.context;
 const subheads=[t('How it works','计算思路'),t('How to check it','如何验证'),active===0?t('My role & handoff','我的职责与交接'):t('Where it stops','适用范围')];
 $('method').innerHTML=s.method.map((v,i)=>'<section><h4>'+subheads[i]+'</h4><p>'+v+'</p></section>').join('');
 $('fields').innerHTML=s.controls.map(([name,min,max,step,display],i)=>
  '<div class="field"><div class="fieldhead"><label for="slider'+i+'">'+name+'</label><output for="slider'+i+'" id="amount'+i+'"></output></div>'+
  '<input type="range" id="slider'+i+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+state[active][i]+'">'+
  '<div class="row bounds"><span>'+display(min)+'</span><span>'+display(max)+'</span></div></div>').join('');
 s.controls.forEach((c,i)=>$('slider'+i).oninput=e=>{state[active][i]=e.target.valueAsNumber;update()});
 update();
}
function navigate(){
 const idx=cases.indexOf(location.hash.slice(1));
 if(idx>=0&&idx!==active){active=idx;$('deep').open=false;render()}
}
$('lang').onclick=()=>{zh=!zh;render()};
$('reset').onclick=()=>setValues(defaults[active]);
window.addEventListener('hashchange',navigate);
active=Math.max(0,cases.indexOf(location.hash.slice(1)));
drawCover();
render();
