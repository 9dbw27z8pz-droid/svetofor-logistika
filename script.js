'use strict';
const $=s=>document.querySelector(s);
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(n,d=2)=>n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:d});
const pct=n=>n==null?'—':fmt(n,2)+'%';
const rub=n=>n==null?'—':fmt(n)+' ₽';
const ratio=(a,b,k=1)=>b>0?a*k/b:null;
const names=['Фамилия и имя','Выполнено расчётов','Продано заявок','Отгружено машин','Рекламации','Исправлено старых заявок','Маржа по отгрузкам, ₽','Обработано документов','Рабочие дни по табелю'];
const example=[
 ['Анна Волкова',162,104,86,2,9,425700,178,22],
 ['Илья Соколов',148,88,74,1,7,354500,149,null],
 ['Мария Орлова',137,75,66,3,11,312400,143,21],
 ['Павел Морозов',116,64,54,2,5,254200,109,19]
];
let page=0,tab=0,month='2026-12',demo=true,model;
const memory=new Map();
const key=()=> 'svetofor.1.'+(demo?'demo':'work')+'.'+month;
function warning(){
 $('#notice').textContent='Браузер не смог сохранить данные. Изменения доступны только до закрытия или обновления страницы.';
}
function load(){
 const id=key();
 if(!memory.has(id)){
 let stored;
 try{stored=JSON.parse(localStorage.getItem(id))}catch{warning()}
 memory.set(id,stored||{plan:80,green:90,yellow:75,off:0,extra:0,
 rows:demo?example.map(r=>r.slice()):Array.from({length:4},(_,i)=>['Логист '+(i+1),...Array(8).fill(null)])});
 }
 model=memory.get(id);
}
function save(){
 try{
 localStorage.setItem(key(),JSON.stringify(model));
 localStorage.setItem('svetofor.last',JSON.stringify({month,demo}));
 $('#notice').textContent='';
 }catch{warning()}
}
function calendar(){
 const [y,m]=month.split('-').map(Number);
 const days=new Date(y,m,0).getDate();
 let weekdays=0;
 for(let i=1;i<=days;i++)if(new Date(y,m-1,i).getDay()%6)weekdays++;
 return {weekdays,weekend:days-weekdays,work:weekdays-model.off+model.extra};
}
function status(row){
 if(row.slice(1,8).every(v=>v===null))return 'Нет данных';
 const name=row[0].trim().toLowerCase();
 if(!name||model.rows.filter(r=>r[0].trim().toLowerCase()===name).length>1)return 'Проверьте имя';
 if(row.slice(1,8).includes(null))return 'Заполните все показатели';
 return 'Готово';
}
function calculate(){
 const rows=model.rows.map(r=>({name:r[0],ready:status(r)==='Готово',values:r.slice(1,8).concat(r[8]??calendar().work),plan:model.plan}));
 const count=rows.filter(r=>r.ready).length;
 const total={name:'Весь отдел',ready:count===4,plan:model.plan*4,values:rows[0].values.map((_,i)=>rows.reduce((s,r)=>s+r.values[i],0))};
 for(const r of [...rows,total]){
 if(!r.ready)continue;
 const [calc,sales,cars,claims,fix,margin,docs,days]=r.values;
 const rate=ratio(cars,r.plan,100);
 const level=rate>=model.green?2:rate>=model.yellow?1:0;
 Object.assign(r,{calc,sales,cars,claims,fix,margin,docs,days,rate,level,
 perDay:ratio(cars,days),profit:ratio(margin,cars),conversion:ratio(sales,calc,100),speed:ratio(calc,days)});
 if(total.ready&&r!==total){
 r.rank=1+rows.filter(other=>other.values[2]>cars).length;
 r.share=ratio(cars,total.values[2],100);
 r.calcShare=ratio(calc,total.values[0],100);
 }
 }
 return {rows,total,count};
}
const colors=['var(--red)','var(--yellow)','var(--green)'];
const labels=['Красный','Жёлтый','Зелёный'];
function gauge(t){
 const value=Math.min(t.rate??0,100);
 return `<div class="gauge"><svg viewBox="0 0 240 130" aria-hidden="true">
 <path d="M12 120a108 108 0 0 1 216 0" fill="none" stroke="#ffffff20" stroke-width="16" stroke-linecap="round"/>
 ${value?`<path d="M12 120a108 108 0 0 1 216 0" fill="none" pathLength="100" stroke="${['#ff8985','#ffc653','#57dfaf'][t.level]}" stroke-dasharray="${value} 101" stroke-width="16" stroke-linecap="round"/>`:''}</svg>
 <div><b>${pct(t.rate)}</b><small>Выполнение плана</small></div></div>`;
}
let focusRow=-1;
function dashboard(){
 const {rows,total:t,count}=calculate();
 const selected=rows[focusRow]??t;
 const picker='<select id="focusRow" aria-label="Чей план показать на диаграмме">'+[t,...rows].map((r,i)=>'<option value="'+(i-1)+'" '+(r===selected?'selected':'')+'>'+escapeText(r.name||'Без имени')+'</option>').join('')+'</select>';
 const text=!t.ready?'Заполнено '+count+' из 4 строк. Для итогов и рейтинга нужны данные всех логистов.':
 t.cars<t.plan?'До выполнения плана осталось отгрузить ещё '+fmt(t.plan-t.cars)+' маш.':t.cars===t.plan?'План отдела выполнен':'Сверх плана отгружено машин — '+fmt(t.cars-t.plan);
 const headers=tab?['Расчёты','Продажи','Продажи / расчёты','Расчётов в день','Рекламации','Исправлено старых заявок','Документы','Доля отгрузок','Доля расчётов']:['Место','План','Факт','Выполнение','Статус','Машин в день','Маржа','На машину','Дни'];
 function line(r){
 const c=colors[r.level];
 const progress=r.ready?`<div class="progress"><div class="track"><div style="width:${Math.min(r.rate,100)}%;--c:${c}"></div></div>${pct(r.rate)}</div>`:'—';
 const pill=r.ready?`<span class="pill" style="--c:${c}"><i class="dot"></i>${labels[r.level]}</span>`:'Нет данных';
 const cells=tab?[fmt(r.calc),fmt(r.sales),pct(r.conversion),fmt(r.speed),fmt(r.claims),fmt(r.fix),fmt(r.docs),pct(r.share),pct(r.calcShare)]:[fmt(r.rank),fmt(r.plan),fmt(r.cars),progress,pill,fmt(r.perDay),rub(r.margin),rub(r.profit),fmt(r.days)];
 const initials=r.name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join('').toUpperCase();
 return `<tr><td><div class="person">${r===t?'':`<span class="avatar">${escapeText(initials)}</span>`}${escapeText(r.name)||'Без имени'}</div></td>${cells.map(x=>'<td>'+x+'</td>').join('')}</tr>`;
 }
 return `<div class="hero"><div><div class="metrics">${[['План, машин',fmt(t.plan)],['Отгружено',fmt(t.cars)],['Маржа отдела',rub(t.margin)]].map(([label,v])=>`<div><small>${label}</small><b>${v}</b></div>`).join('')}</div><div class="summary">${text}</div></div><div class="chart">${gauge(selected)}${picker}</div></div>
 <section><div class="row"><h2>${tab?'Продажи и нагрузка':'Рейтинг логистов'}</h2><div class="tabs">${['Отгрузки','Продажи и нагрузка'].map((s,i)=>`<button data-tab="${i}" class="${i===tab?'active':''}">${s}</button>`).join('')}</div></div>
 <div class="scroll"><table><thead><tr><th>Логист</th>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.sort((a,b)=>a.rank-b.rank).map(line).join('')}</tbody><tfoot>${line(t)}</tfoot></table></div>
 <div class="legend">${tab?'Доли рассчитаны от итогов отдела. Для просмотра всех столбцов прокрутите таблицу вправо.':['Менее '+pct(model.yellow),'От '+pct(model.yellow)+' до '+pct(model.green)+' (не включая)','От '+pct(model.green)].map((s,i)=>`<span><i class="dot" style="--c:${colors[i]}"></i> ${s}</span>`).join('')}</div></section>`;
}
function inputs(){
 return `<p>Заполните семь показателей для каждого логиста. Если рабочие дни совпадают с графиком (${calendar().work}), оставьте последнее поле пустым. Маржа может быть отрицательной.</p>
 <form id="data">${model.rows.map((r,i)=>`<section><div class="row"><h2>Логист ${i+1}</h2><span id="state${i}">${status(r)}</span></div><div class="fields">${r.map((v,j)=>`<label>${names[j]}<input data-i="${i}" data-j="${j}" value="${escapeText(v??'')}" ${j===0?'maxlength="60"':`type="number" step="${j===6||j===8?'any':1}" ${j===6?'':'min="0"'} ${j===8?'max="31" placeholder="'+calendar().work+'"':''}`}></label>`).join('')}</div></section>`).join('')}<button class="primary">Показать сводку</button></form>`;
}
function rules(){
 const {weekdays,work,weekend}=calendar();
 const fields=[['plan','План на логиста, машин',1],['yellow','Жёлтый порог, %',0],['green','Зелёный порог, %',0],['off','Нерабочие будни',0,weekdays],['extra','Рабочие выходные',0,weekend]];
 return `<section><form id="rules"><h2>Настройки месяца</h2><div class="fields">${fields.map(([id,label,min,max])=>`<label>${label}<input required type="number" id="${id}" min="${min}" ${max==null?'':'max="'+max+'"'} step="${['yellow','green'].includes(id)?'any':'1'}" value="${model[id]}"></label>`).join('')}</div>
 <p id="days">Будних дней — ${weekdays}. По графику — ${work}.</p><p id="error" role="alert"></p>
 <button class="primary">Сохранить настройки</button></form></section>
 <section class="help"><h2>Как считаются показатели</h2><ul>
 <li>План отдела равен четырём индивидуальным планам. Отпуск и больничный меняют дневные показатели, план остаётся прежним.</li>
 <li>Цвет зависит от доли выполненного плана. Ниже жёлтого порога статус красный. Рейтинг и премирование зависят от числа отгрузок. При равенстве место общее.</li>
 <li>Для отдела показатели за день делятся на сумму рабочих дней логистов. Маржа на машину равна общей марже, делённой на число отгрузок.</li>
 <li>Продажи делятся на расчёты за месяц. Продажи по прежним расчётам могут дать больше 100%.</li>
 <li>Рекламации, исправления старых заявок и документы отражают нагрузку. Их количество не определяет вину сотрудника.</li>
 <li>Прочерк означает отсутствие данных или деление на ноль. Для итогов нужны четыре разных имени и все семь показателей у каждого.</li></ul></section>`;
}
function render(){
 focusRow=-1;
 $('#context').textContent='ЛОГИСТИКА  /  '+(demo?'ДЕМОНСТРАЦИЯ':'РАБОЧИЕ ДАННЫЕ');
 $('#mode').textContent=demo?'Рабочие данные':'Посмотреть демо';
 $('#month').value=month;
 $('h1').textContent=['Отгрузки отдела','Показатели логистов','Правила и график'][page];
 $('#action').textContent=page?'К сводке':'Ввести данные';
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i===page));
 $('#view').innerHTML=[dashboard,inputs,rules][page]();
 if(page===0)$('#view').onchange=e=>{
 if(e.target.id!=='focusRow')return;
 focusRow=Number(e.target.value);
 const {rows,total}=calculate();
 $('.gauge').outerHTML=gauge(rows[focusRow]??total);
 };
 if(page===1){
 $('#data').oninput=e=>{
 const el=e.target,{i,j}=el.dataset;
 if(!el.validity.valid){el.reportValidity();return}
 model.rows[i][j]=j==='0'?el.value:el.value===''?null:el.valueAsNumber;
 model.rows.forEach((r,k)=>$('#state'+k).textContent=status(r));
 save();
 };
 $('#data').onsubmit=e=>{e.preventDefault();navigate(0)};
 }
 if(page===2){
 const {weekdays}=calendar();
 const work=()=>weekdays-$('#off').valueAsNumber+$('#extra').valueAsNumber;
 $('#rules').oninput=()=>{
 $('#error').textContent='';
 $('#days').textContent='Будних дней — '+weekdays+'. По графику — '+fmt(Number.isFinite(work())?work():null)+'.';
 };
 $('#rules').onsubmit=e=>{
 e.preventDefault();
 if($('#green').valueAsNumber<=$('#yellow').valueAsNumber||work()<=0){
 $('#error').textContent='Зелёный порог должен быть выше жёлтого, а рабочих дней должно быть больше нуля.';return;
 }
 document.querySelectorAll('#rules input').forEach(el=>model[el.id]=el.valueAsNumber);
 save();navigate(0);
 };
 }
}
function navigate(next){
 if(page===1&&!$('#data').reportValidity())return;
 page=next;render();window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.dataset.page!=null)navigate(+b.dataset.page);
 if(b.dataset.tab!=null){tab=+b.dataset.tab;render()}
});
$('#action').onclick=()=>navigate(page?0:1);
$('#mode').onclick=()=>{
 if(page===1&&!$('#data').reportValidity())return;
 demo=!demo;load();save();navigate(0);
};
$('#month').onchange=e=>{
 if(!e.target.validity.valid||(page===1&&!$('#data').reportValidity())){e.target.value=month;return}
 month=e.target.value;load();save();render();
};
try{
 const last=JSON.parse(localStorage.getItem('svetofor.last'));
 if(last){month=last.month;demo=last.demo}
}catch{warning()}
load();render();
