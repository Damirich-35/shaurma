const money=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)+' ₽';
const $=id=>document.getElementById(id);
const byId=id=>menu.find(p=>p.id===id);
const canCustomize=p=>p?.cat==='Шаурма'||p?.id==='combo';
const addonList=(p,ids)=>canCustomize(p)&&Array.isArray(ids)?addons.filter(a=>ids.includes(a.id)).map(a=>a.id):[];
const keyOf=(id,ids)=>[id,...ids].join('|');
const unitPrice=(p,ids)=>p.price+addons.filter(a=>ids.includes(a.id)).reduce((sum,a)=>sum+a.price,0);
const storageKey='lavash-cart';
function readCart(){
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)||'[]');
    const entries=Array.isArray(data)?data:(data&&typeof data==='object'?Object.entries(data).map(([id,qty])=>({id,qty,addons:[]})):[]);
    const rows=new Map();
    for(const entry of entries){
      const p=byId(entry?.id);if(!p||!Number.isInteger(entry.qty)||entry.qty<=0)continue;
      const ids=addonList(p,entry.addons),key=keyOf(p.id,ids),qty=Math.min(99,(rows.get(key)?.qty||0)+entry.qty);
      rows.set(key,{id:p.id,addons:ids,qty});
    }
    return [...rows.values()];
  }catch{return []}
}
let cart=readCart(),selected='Все блюда',toastTimer,priorFocus,configured=null,dialogPriorFocus,lastOpen=0;
const saveCart=()=>{try{localStorage.setItem(storageKey,JSON.stringify(cart))}catch{}};
const count=()=>cart.reduce((sum,row)=>sum+row.qty,0);
const amount=()=>cart.reduce((sum,row)=>sum+unitPrice(byId(row.id),row.addons)*row.qty,0);
const isFriday=()=>new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:promotion.timeZone}).format(new Date())===promotion.weekday;
const discount=()=>isFriday()?Math.round(amount()*promotion.discountPercent)/100:0;
const payable=()=>Math.round((amount()-discount())*100)/100;
function updateTotals(){
  const d=discount();$('discountDetails').hidden=d===0;$('subtotal').textContent=money(amount());$('discountValue').textContent='−'+money(d);
  $('total').textContent=money(payable());$('mobileTotal').textContent=money(payable());
  const n=count();$('mobileCount').textContent=n+' '+(n%100>=11&&n%100<=14?'позиций':n%10===1?'позиция':n%10>=2&&n%10<=4?'позиции':'позиций');
}
const filters=['Все блюда','Шаурма','Комбо','Закуски','Напитки','Горячие напитки'];
const availablePhotos=new Set();
function renderFilters(){$('filters').innerHTML=filters.map(c=>'<button class="filter '+(selected===c?'active':'')+'" data-filter="'+c+'" aria-pressed="'+(selected===c)+'">'+c+'</button>').join('')}
function renderMenu(){
  $('products').innerHTML=menu.filter(p=>selected==='Все блюда'||selected===p.cat||(selected==='Горячие напитки'&&Boolean(p.gift))).map(p=>'<article class="product"><div class="product-photo '+(availablePhotos.has(p.id)?'loaded':'')+'" style="'+(availablePhotos.has(p.id)?'background-image:url('+p.id+'.jpg)':'')+'"><span class="fallback">'+p.emoji+'</span>'+(p.tag?'<span class="label">'+p.tag+'</span>':'')+'</div><div class="product-body"><div class="product-title"><h3>'+p.name+'</h3><span class="weight">'+p.weight+'</span></div><p class="description">'+p.desc+'</p>'+(p.gift?'<span class="gift-label">🎁 Шоколадка в подарок</span>':'')+'<div class="product-bottom"><span class="price">'+money(p.price)+'</span><button class="add" data-product="'+p.id+'" aria-label="'+(canCustomize(p)?'Выбрать добавки: ':'В корзину: ')+p.name+'">+ <span class="add-text">'+(canCustomize(p)?'Выбрать':'В корзину')+'</span></button></div></div></article>').join('');
}
function addonNames(ids){return addons.filter(a=>ids.includes(a.id)).map(a=>a.name+(a.price?' (+'+money(a.price)+')':''))}
function renderCart(){
  $('headerCount').textContent=count();$('drawerCount').textContent=count()?'('+count()+')':'';updateTotals();$('checkout').hidden=!count();
  $('cartItems').innerHTML=count()?cart.map(row=>{
    const p=byId(row.id),key=keyOf(p.id,row.addons);
    return '<div class="cart-line"><div class="cart-thumb" style="'+(availablePhotos.has(p.id)?'background-image:url('+p.id+'.jpg)':'')+'">'+(availablePhotos.has(p.id)?'':p.emoji)+'</div><div class="cart-details"><strong>'+p.name+'</strong>'+(row.addons.length?'<small class="cart-addons">'+addonNames(row.addons).join(', ')+'</small>':'')+(p.gift?'<small class="cart-gift">🎁 '+p.gift+' × '+row.qty+' — бесплатно</small>':'')+'<small>'+money(unitPrice(p,row.addons)*row.qty)+' · '+money(unitPrice(p,row.addons))+'/шт.</small><button class="remove" data-remove="'+key+'">Удалить</button></div><div class="qty"><button data-key="'+key+'" data-delta="-1" aria-label="Убрать '+p.name+'">−</button><span>'+row.qty+'</span><button data-key="'+key+'" data-delta="1" aria-label="Добавить '+p.name+'" '+(row.qty>=99?'disabled':'')+'>+</button></div></div>';
  }).join(''):'<div class="empty"><span>🛍️</span><h3>Пока пусто</h3><p>Добавьте что-нибудь вкусное из меню.</p><button class="primary" id="backMenu">К меню</button></div>';
}
function changeLine(key,delta){
  const row=cart.find(r=>keyOf(r.id,r.addons)===key);if(!row)return;
  row.qty=Math.max(0,Math.min(99,row.qty+delta));if(!row.qty)cart=cart.filter(r=>r!==row);saveCart();renderCart();
}
function addProduct(id,ids=[]){
  const p=byId(id);if(!p)return;ids=addonList(p,ids);const key=keyOf(id,ids);const existing=cart.find(r=>keyOf(r.id,r.addons)===key);
  if(existing){if(existing.qty>=99)return;existing.qty++}else cart.push({id,addons:ids,qty:1});
  saveCart();renderCart();$('toast').textContent=p.name+' — в корзине';$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,1800);
}
function getAddonSelection(){return [...$('addonOptions').querySelectorAll('input:checked')].map(e=>e.value)}
function updateAddonPrice(){if(configured)$('addonTotal').textContent=money(unitPrice(configured,getAddonSelection()))}
function openAddons(p){
  configured=p;dialogPriorFocus=document.activeElement;$('addonTitle').textContent=p.name;
  $('addonOptions').innerHTML=addons.map(a=>'<label class="addon-choice"><input type="checkbox" value="'+a.id+'"><span>'+a.name+'</span><strong>'+(a.price?'+'+money(a.price):'Бесплатно')+'</strong></label>').join('');
  updateAddonPrice();$('addonDialog').showModal();document.body.style.overflow='hidden';
}
function closeAddons(){if($('addonDialog').open)$('addonDialog').close();configured=null;document.body.style.overflow='';dialogPriorFocus?.focus()}
$('addonOptions').addEventListener('change',updateAddonPrice);
$('closeAddons').addEventListener('click',closeAddons);
$('addonDialog').addEventListener('close',()=>{configured=null;document.body.style.overflow=''});
$('addonForm').addEventListener('submit',e=>{e.preventDefault();if(configured){addProduct(configured.id,getAddonSelection());closeAddons()}});
function openCart(){updateTotals();priorFocus=document.activeElement;$('overlay').hidden=false;$('cart').hidden=false;document.body.style.overflow='hidden';$('closeCart').focus()}
function closeCart(){$('overlay').hidden=true;$('cart').hidden=true;document.body.style.overflow='';priorFocus?.focus()}
document.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.product){const p=byId(el.dataset.product);if(canCustomize(p))openAddons(p);else addProduct(p.id)}
  if(el.dataset.key)changeLine(el.dataset.key,Number(el.dataset.delta));
  if(el.dataset.remove){cart=cart.filter(r=>keyOf(r.id,r.addons)!==el.dataset.remove);saveCart();renderCart()}
  if(el.dataset.filter){selected=el.dataset.filter;renderFilters();renderMenu()}
  if(el.id==='backMenu'){closeCart();location.hash='menu'}
});
$('openCart').addEventListener('click',openCart);$('openCartMobile').addEventListener('click',openCart);$('closeCart').addEventListener('click',closeCart);$('overlay').addEventListener('click',closeCart);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('cart').hidden)closeCart();if(e.key==='Tab'&&!$('cart').hidden){const focusable=[...$('cart').querySelectorAll('button,input,textarea')].filter(el=>el.offsetParent!==null&&!el.disabled);if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0]?.focus()}}});
function getMethod(){return document.querySelector('input[name="receive"]:checked')?.value||'Самовывоз'}
function syncMethod(){const delivery=getMethod()==='Доставка';$('deliveryField').hidden=!delivery;$('deliveryAddress').required=delivery;$('pickupAddress').hidden=delivery;clearError()}
function clearError(){$('formError').hidden=true;$('customer').removeAttribute('aria-invalid');$('deliveryAddress').removeAttribute('aria-invalid')}
function error(message,input){$('formError').textContent=message;$('formError').hidden=false;if(input){input.setAttribute('aria-invalid','true');input.focus()}return null}
function makeOrder(){
  clearError();
  if(!count())return error('Корзина пуста. Добавьте блюда.');
  const name=$('customer').value.trim(),method=getMethod(),address=$('deliveryAddress').value.trim(),comment=$('comment').value.trim();
  if(!name)return error('Укажите ваше имя.',$('customer'));
  if(method==='Доставка'&&!address)return error('Укажите адрес доставки.',$('deliveryAddress'));
  const d=discount(),total=Math.round((amount()-d)*100)/100;
  const lines=['Учебный заказ — «Сытый Батыр»','',...cart.map(row=>{const p=byId(row.id);return p.name+(row.addons.length?' ['+addonNames(row.addons).join(', ')+']':'')+' × '+row.qty+' — '+money(unitPrice(p,row.addons)*row.qty)+(p.gift?' (подарок: '+p.gift+' × '+row.qty+', бесплатно)':'')}),'','Стоимость блюд: '+money(amount())];
  if(d)lines.push('Скидка пятницы '+promotion.discountPercent+'%: −'+money(d));lines.push('Итого: '+money(total),'Имя: '+name,'Способ получения: '+method,'Адрес: '+(method==='Доставка'?address:'г. Октябрьский, проспект Ленина, 9'));if(comment)lines.push('Комментарий: '+comment);return lines.join('\n');
}
$('checkout').addEventListener('change',e=>{if(e.target.name==='receive')syncMethod()});
$('customer').addEventListener('input',clearError);$('deliveryAddress').addEventListener('input',clearError);
$('checkout').addEventListener('submit',e=>{e.preventDefault();const order=makeOrder();if(!order)return;if(Date.now()-lastOpen<2500)return;lastOpen=Date.now();updateTotals();window.open('https://t.me/DamirDamirich?text='+encodeURIComponent(order),'_blank','noopener,noreferrer');$('orderStatus').textContent='Нажмите «Отправить» в Telegram, если это согласованный тест.'});
$('copyOrder').addEventListener('click',async()=>{const order=makeOrder();if(!order)return;try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(order);$('orderStatus').textContent='Текст заказа скопирован.'}catch{const t=document.createElement('textarea');t.value=order;t.className='copy-fallback';$('checkout').append(t);t.select();try{if(!document.execCommand('copy'))throw Error();$('orderStatus').textContent='Текст заказа скопирован.';t.remove()}catch{$('orderStatus').textContent='Скопируйте выделенный текст вручную.';t.className='manual-copy'}}});
renderFilters();renderMenu();renderCart();syncMethod();for(const p of menu){const img=new Image();img.onload=()=>{availablePhotos.add(p.id);renderMenu();renderCart()};img.src=p.id+'.jpg'}
setInterval(updateTotals,60000);
