(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const r of i)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&s(o)}).observe(document,{childList:!0,subtree:!0});function n(i){const r={};return i.integrity&&(r.integrity=i.integrity),i.referrerPolicy&&(r.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?r.credentials="include":i.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function s(i){if(i.ep)return;i.ep=!0;const r=n(i);fetch(i.href,r)}})();const Pt={members:"M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4 0-8 2-8 4.5V20h16v-1.5C20 16 16 14 12 14Z",scores:"M4 4h7v7H4Zm9 0h7v7h-7ZM4 13h7v7H4Zm9 3h3v1h-2v2h-1v-2h-2v-1h2v-2h1Zm4 0h3v1h-3Zm0 3h3v1h-3Z",debts:"M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-2h2Zm0-4h-2V7h2Z",history:"M13 3a9 9 0 1 0 8.94 8H20a7 7 0 1 1-2.05-4.95L15 9h6V3l-2.2 2.2A8.96 8.96 0 0 0 13 3Zm-1 4v6l4.5 2.7.8-1.3-3.8-2.25V7Z",session:"M3 5h18v2H3Zm2 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm2 3v2h4v-2Zm6 0v2h4v-2Zm-6 4v2h10v-2Z"};function xt(t,e="page-ico"){const n=Pt[t];return n?`<svg class="${e}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${n}"/></svg>`:""}function pt(t,e){return`
    <div class="page-title">
      <span class="page-title__icon" aria-hidden="true">${xt(t)}</span>
      <h2 tabindex="-1">${e}</h2>
    </div>`}const Jt={members:"Thành viên · Score Deck",scores:"Điểm bài · Score Deck",debts:"Nợ tiền · Score Deck",history:"Lịch sử · Score Deck"};function $t(){return typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`id-${Date.now()}-${Math.random().toString(16).slice(2)}`}function V(){return new Date().toISOString()}function vt(t){return[...t].sort((e,n)=>new Date(n.updatedAt||n.createdAt||0).getTime()-new Date(e.updatedAt||e.createdAt||0).getTime())}function gt(){return{appMeta:{version:2},members:[],scoreSessions:[],debtNotes:[]}}function ut(t,e){var s;const n={};for(const i of e)n[i]=0;for(const i of t)for(const r of e){const o=(s=i.scores)==null?void 0:s[r];n[r]+=typeof o=="number"&&Number.isFinite(o)?o:0}return n}function Vt(t){return typeof structuredClone=="function"?structuredClone(t):JSON.parse(JSON.stringify(t))}function Rt(t){const e=V(),n=[...t.memberIds],s=t.rounds?Vt(t.rounds):[];return{id:$t(),title:(t.title||"").trim(),memberIds:n,rounds:s,totals:ut(s,n),createdAt:e,updatedAt:e}}function Kt(t){const e=V();return{id:$t(),memberId:t.memberId,direction:t.direction==="owed"?"owed":"owe",amount:t.amount,note:(t.note||"").trim(),status:t.status==="paid"?"paid":"open",createdAt:e,updatedAt:e}}function Gt(t){if(!t||typeof t!="object")return null;const e=Number(t.amount);if(!Number.isFinite(e)||e<=0)return null;let n=typeof t.memberId=="string"?t.memberId:"",s=t.direction==="owed"?"owed":t.direction==="owe"?"owe":"";return!n&&typeof t.fromMemberId=="string"&&typeof t.toMemberId=="string"&&(n=t.toMemberId,s="owe"),!n||!s?null:{id:typeof t.id=="string"?t.id:$t(),memberId:n,direction:s,amount:Math.round(e),note:typeof t.note=="string"?t.note:"",status:t.status==="paid"?"paid":"open",createdAt:typeof t.createdAt=="string"?t.createdAt:V(),updatedAt:typeof t.updatedAt=="string"?t.updatedAt:V()}}function jt(t,e){const n=e(t.memberId);return t.direction==="owed"?`${n} nợ tôi`:`Tôi nợ ${n}`}function zt(t,e){let n=0,s=0;const i=Object.fromEntries(e.map(o=>[o.id,0]));for(const o of t)o.status==="open"&&(o.direction==="owed"?(s+=o.amount,o.memberId in i&&(i[o.memberId]+=o.amount)):(n+=o.amount,o.memberId in i&&(i[o.memberId]-=o.amount)));const r=e.map(o=>({id:o.id,name:o.name,bal:i[o.id]||0})).filter(o=>o.bal!==0).sort((o,d)=>d.bal-o.bal);return{myOwe:n,theyOwe:s,perPerson:r}}function Qt(t){return{id:$t(),name:t.trim(),createdAt:V()}}const Nt="score-deck:v1";let rt=null;const At=new Set;function kt(t){return Array.isArray(t)}function Wt(t){return typeof structuredClone=="function"?structuredClone(t):JSON.parse(JSON.stringify(t))}function Ht(t){if(!t||typeof t!="object")return!1;const e=t;return kt(e.members)&&kt(e.scoreSessions)&&kt(e.debtNotes)}function Yt(t){return!t||typeof t!="object"||typeof t.id!="string"||typeof t.name!="string"||!t.name.trim()?null:{id:t.id,name:t.name.trim(),createdAt:typeof t.createdAt=="string"?t.createdAt:new Date().toISOString()}}function te(t,e){if(!t||typeof t!="object")return null;const n=t.scores&&typeof t.scores=="object"?t.scores:{},s={};for(const i of e){const r=Number(n[i]);s[i]=Number.isFinite(r)&&Number.isInteger(r)?r:0}return{scores:s}}function ee(t){if(!t||typeof t!="object"||typeof t.id!="string")return null;const e=Array.isArray(t.memberIds)?t.memberIds.filter(s=>typeof s=="string"):[];if(e.length<2)return null;const n=Array.isArray(t.rounds)?t.rounds.map(s=>te(s,e)).filter(Boolean):[];return{id:t.id,title:typeof t.title=="string"?t.title:"",memberIds:e,rounds:n,totals:ut(n,e),createdAt:typeof t.createdAt=="string"?t.createdAt:new Date().toISOString(),updatedAt:typeof t.updatedAt=="string"?t.updatedAt:new Date().toISOString()}}function Ft(t){return{appMeta:{version:2,...t.appMeta||{}},members:t.members.map(Yt).filter(Boolean),scoreSessions:t.scoreSessions.map(ee).filter(Boolean),debtNotes:t.debtNotes.map(Gt).filter(Boolean)}}function _t(t){try{return localStorage.setItem(Nt,JSON.stringify(t)),{ok:!0}}catch(e){const n=e&&typeof e=="object"&&"name"in e&&e.name==="QuotaExceededError"?"Bộ nhớ máy đầy — không lưu được. Hãy export rồi xóa bớt data.":"Không lưu được dữ liệu trên máy này (có thể đang chặn localStorage).";return typeof window<"u"&&window.dispatchEvent(new CustomEvent("score-deck:storage-error",{detail:n})),{ok:!1,error:n}}}function ne(){try{const t=localStorage.getItem(Nt);if(!t)return gt();const e=JSON.parse(t);return Ht(e)?Ft(e):gt()}catch{return gt()}}function Xt(){At.forEach(t=>{try{t()}catch{}})}function se(t){return At.add(t),()=>At.delete(t)}function K(){return rt||(rt=ne(),_t(rt)),rt}function ie(){rt=null}function Bt(t){const e=_t(t);return e.ok&&(rt=t),e}function j(t){const e=K(),n=Wt(e);return t(n),_t(n).ok?(rt=n,{store:n,ok:!0}):{store:e,ok:!1}}function re(){const t=gt();return Bt(t),t}function oe(){return JSON.stringify(K(),null,2)}function ae(t){try{const e=JSON.parse(t);if(!Ht(e))return{ok:!1,error:"File không đúng định dạng Score Deck."};const n=e.members.length,s=e.scoreSessions.length,i=e.debtNotes.length,r=Ft(e),o=[],d=n-r.members.length,p=s-r.scoreSessions.length,w=i-r.debtNotes.length;return d>0&&o.push(`${d} thành viên`),p>0&&o.push(`${p} phiên điểm`),w>0&&o.push(`${w} ghi nợ`),{ok:!0,store:r,warnings:o}}catch{return{ok:!1,error:"Không đọc được file JSON."}}}function le(t){const e=Bt(t);return e.ok&&Xt(),e}function ce(){const t=oe(),e=new Date().toISOString().slice(0,10).replace(/-/g,""),n=new Blob([t],{type:"application/json"}),s=URL.createObjectURL(n),i=document.createElement("a");i.href=s,i.download=`score-deck-backup-${e}.json`,i.click(),URL.revokeObjectURL(s)}function de(t,e){const n=t.scoreSessions.some(i=>{var r;return(r=i.memberIds)==null?void 0:r.includes(e)}),s=t.debtNotes.some(i=>i.memberId===e);return n||s}function St(t){return new Map(t.map(e=>[e.id,e.name]))}typeof window<"u"&&window.addEventListener("storage",t=>{t.key===Nt&&(ie(),Xt())});let Tt=0;const ue=new Intl.DateTimeFormat("vi-VN",{dateStyle:"short",timeStyle:"short"});function k(t,e="ok"){const n=document.getElementById("toast");n&&(n.hidden=!1,n.textContent="",requestAnimationFrame(()=>{n.textContent=t}),n.classList.toggle("toast--err",e==="err"),n.classList.toggle("toast--ok",e==="ok"),clearTimeout(Tt),Tt=window.setTimeout(()=>{n.hidden=!0},2800))}function bt(t){try{return ue.format(new Date(t))}catch{return t}}function v(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function G(t,e,n,s){t.addEventListener(e,i=>{const r=i.target.closest(n);!r||!t.contains(r)||s(i,r)})}function me(t,e='input[type="number"]'){const n=[...t.querySelectorAll(e)];n.forEach((s,i)=>{s.addEventListener("focus",()=>{s.select()}),s.addEventListener("keydown",r=>{if(r.key!=="Enter")return;r.preventDefault();const o=n[i+1];if(o){o.focus();return}t.requestSubmit()})})}function yt(t,e='input:not([type="hidden"]), select, textarea, button'){const n=t.querySelector(e);n&&"focus"in n&&n.focus()}function Zt(t){const e=t==="paid";return`<span class="badge ${e?"badge-paid":"badge-open"}">${e?"Đã trả":"Còn nợ"}</span>`}function Ut(t){const e=t==="owed";return`<span class="badge ${e?"badge-owed":"badge-owe"}">${e?"Họ nợ tôi":"Tôi nợ"}</span>`}let it=null;function be(){it=null}function pe(t,e){var o;const s=[...K().members].sort((d,p)=>d.name.localeCompare(p.name,"vi",{sensitivity:"base"}));t.innerHTML=`
    <section class="panel">
      ${pt("members","Thành viên")}
      <p class="muted">Danh sách dùng chung cho điểm bài và sổ nợ.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          <form id="member-form" class="row-form">
            <label class="grow">
              <span class="sr-only">Tên thành viên</span>
              <input name="name" type="text" placeholder="Tên thành viên" autocomplete="off" maxlength="40" required />
            </label>
            <button type="submit" class="btn btn-primary">Thêm</button>
          </form>
          <p id="member-error" class="form-error" hidden></p>
          ${s.length>=2?'<p class="muted small tip">Đủ người rồi — <a class="inline-link" href="#/scores">tạo phiên điểm</a> hoặc <a class="inline-link" href="#/debts">ghi nợ</a>.</p>':s.length===1?'<p class="muted small tip">Thêm thêm ít nhất 1 người nữa để tạo phiên điểm.</p>':""}
        </div>
        <div class="layout-split__main">
          <h3 class="subhead">Danh sách (${s.length})</h3>
          <ul class="list" id="member-list">
            ${s.length===0?'<li class="empty">Chưa có thành viên. Thêm tên để bắt đầu.</li>':s.map(d=>it===d.id?`
                <li class="list-item list-item--edit" data-id="${d.id}">
                  <form class="row-form edit-form" data-edit-form>
                    <label class="grow">
                      <span class="sr-only">Tên mới</span>
                      <input name="name" type="text" value="${v(d.name)}" maxlength="40" required />
                    </label>
                    <button type="submit" class="btn btn-primary">Lưu</button>
                    <button type="button" class="btn btn-ghost" data-action="cancel">Huỷ</button>
                  </form>
                </li>`:`
                <li class="list-item" data-id="${d.id}">
                  <span class="list-item__name">${v(d.name)}</span>
                  <div class="list-item__actions">
                    <button type="button" class="btn btn-ghost" data-action="edit">Sửa</button>
                    <button type="button" class="btn btn-danger" data-action="delete">Xóa</button>
                  </div>
                </li>`).join("")}
          </ul>
        </div>
      </div>
    </section>
  `;const i=t.querySelector("#member-form"),r=t.querySelector("#member-error");i.addEventListener("submit",d=>{d.preventDefault();const p=String(new FormData(i).get("name")||"").trim();if(!p){r.hidden=!1,r.textContent="Tên không được để trống.";return}if(K().members.some(f=>f.name.toLowerCase()===p.toLowerCase())){r.hidden=!1,r.textContent="Tên đã tồn tại.";return}r.hidden=!0;const{ok:b}=j(f=>{f.members.push(Qt(p))});b&&(i.reset(),k("Đã thêm thành viên."),e.onChange(),queueMicrotask(()=>yt(t,'#member-form input[name="name"]')))}),(o=t.querySelector("[data-edit-form]"))==null||o.addEventListener("submit",d=>{var I;d.preventDefault();const p=d.target,w=(I=p.closest("li[data-id]"))==null?void 0:I.getAttribute("data-id");if(!w)return;const b=String(new FormData(p).get("name")||"").trim();if(!b){k("Tên không được để trống.","err");return}if(K().members.some($=>$.id!==w&&$.name.toLowerCase()===b.toLowerCase())){k("Tên đã tồn tại.","err");return}const{ok:f}=j($=>{const u=$.members.find(_=>_.id===w);u&&(u.name=b)});f&&(it=null,k("Đã cập nhật tên."),e.onChange())}),G(t,"click","#member-list button[data-action]",(d,p)=>{const w=p.closest("li[data-id]"),b=w==null?void 0:w.getAttribute("data-id");if(!b)return;const f=p.getAttribute("data-action"),I=K(),$=I.members.find(u=>u.id===b);if($){if(f==="cancel"){it=null,e.onChange();return}if(f==="edit"){it=b,e.onChange(),queueMicrotask(()=>yt(t,'[data-edit-form] input[name="name"]'));return}if(f==="delete"){if(de(I,b)){k("Không xóa được: thành viên đang dùng trong phiên hoặc nợ.","err");return}if(!confirm(`Xóa thành viên “${$.name}”?`))return;const{ok:u}=j(_=>{_.members=_.members.filter(H=>H.id!==b)});if(!u)return;it===b&&(it=null),k("Đã xóa thành viên."),e.onChange()}}})}let A=null,Ct=null,J=!1,U="all",C=0,N={};const x={title:"",memberIds:[]};function st(t,e=null){C=0,N={};for(const n of t)e&&typeof e[n]=="number"?N[n]=String(e[n]):N[n]=""}function fe(t){Ct!==t&&(A=null,J=!1,C=0,N={},Ct=t)}function he(){A=null,Ct=null,J=!1,U="all",C=0,N={},x.title="",x.memberIds=[]}function qt(t,e=null){A=null,J=!1,C=0,N={},e!=null&&e.navigate&&e.navigate("#/scores")}function ge(t,e,n=null){const s=K(),i=n&&s.scoreSessions.some(o=>o.id===n)?n:null;if(n&&!i){e.navigate("#/scores");return}fe(i);const r=i?s.scoreSessions.find(o=>o.id===i):null;r?ye(t,s,r,e):ve(t,s,e)}function ve(t,e,n){const s=St(e.members),i=vt(e.scoreSessions);t.innerHTML=`
    <section class="panel">
      ${pt("scores","Điểm bài")}
      <p class="muted">Tạo phiên chơi, nhập điểm từng vòng.</p>
      <div class="layout-split">
        <div class="layout-split__aside">
          ${e.members.length<2?'<p class="callout">Cần ít nhất 2 thành viên. <a class="inline-link" href="#/members">Thêm thành viên</a></p>':`
          <form id="new-session" class="stack-form">
            <label>
              Tiêu đề (tuỳ chọn)
              <input name="title" type="text" placeholder="VD: Tối thứ 6" maxlength="60" value="${v(x.title)}" />
            </label>
            <fieldset>
              <legend>Chọn người chơi (≥ 2)</legend>
              <div class="check-grid">
                ${e.members.map(o=>{const d=x.memberIds.includes(o.id)?"checked":"";return`
                  <label class="check">
                    <input type="checkbox" name="member" value="${o.id}" ${d} />
                    <span>${v(o.name)}</span>
                  </label>`}).join("")}
              </div>
            </fieldset>
            <p id="score-error" class="form-error" hidden></p>
            <button type="submit" class="btn btn-primary btn-block">Tạo phiên</button>
          </form>`}
        </div>
        <div class="layout-split__main">
          <h3 class="subhead">Phiên gần đây</h3>
          <ul class="list" id="session-list">
            ${i.length===0?'<li class="empty">Chưa có phiên nào. <a class="inline-link" href="#/members">Thêm thành viên</a> rồi tạo phiên bên trái.</li>':i.map(o=>{const d=o.memberIds.map(f=>s.get(f)||"?").join(", "),p=o.title||"Phiên không tên",w=[...o.memberIds].map(f=>{var I;return{id:f,t:((I=o.totals)==null?void 0:I[f])??0}}).sort((f,I)=>I.t-f.t)[0],b=w?` · dẫn: ${s.get(w.id)||"?"}: ${w.t}`:"";return`
                  <li class="list-item">
                    <div>
                      <div class="list-item__name">${v(p)}</div>
                      <div class="muted small">${bt(o.updatedAt)} · ${v(d)}${v(b)}</div>
                    </div>
                    <button type="button" class="btn btn-ghost" data-open="${o.id}">Mở</button>
                  </li>`}).join("")}
          </ul>
        </div>
      </div>
    </section>
  `;const r=t.querySelector("#new-session");r==null||r.addEventListener("input",o=>{const d=o.target;d instanceof HTMLInputElement&&d.name==="title"&&(x.title=d.value)}),r==null||r.addEventListener("change",o=>{const d=o.target;if(d instanceof HTMLInputElement&&(d.name==="member"||d.type==="checkbox")){const p=new FormData(r);x.memberIds=p.getAll("member").map(String)}}),r==null||r.addEventListener("submit",o=>{o.preventDefault();const d=new FormData(r);x.title=String(d.get("title")||""),x.memberIds=d.getAll("member").map(String);const p=t.querySelector("#score-error");if(x.memberIds.length<2){p&&(p.hidden=!1,p.textContent="Chọn ít nhất 2 thành viên.");return}const w=Rt({title:x.title,memberIds:x.memberIds,rounds:[]}),{ok:b}=j(f=>{f.scoreSessions.push(w)});b&&(x.title="",x.memberIds=[],k("Đã tạo phiên."),n.navigate(`#/scores/${w.id}`))}),G(t,"click","[data-open]",(o,d)=>{const p=d.getAttribute("data-open");p&&(A=null,J=!1,n.navigate(`#/scores/${p}`))})}function ye(t,e,n,s){var M,F,et,Z,at,W,ht,Lt,Et;const i=St(e.members),r=a=>i.get(a)||"?",o=n.rounds.length>0?n.rounds.length-1:-1,d=A!==null&&A>=0&&A<n.rounds.length,p=d?n.rounds[A]:null,b=[...n.memberIds].map(a=>{var c;return{id:a,total:((c=n.totals)==null?void 0:c[a])??0}}).sort((a,c)=>c.total-a.total).map((a,c)=>`
      <div class="rank-chip ${c===0?"is-lead":""}">
        <span class="rank-chip__name">${v(r(a.id))}</span>
        <span class="rank-chip__score">${a.total}</span>
      </div>`).join(""),f=n.memberIds.map(a=>`<th>${v(r(a))}</th>`).join(""),I=[...n.rounds].map((a,c)=>({round:a,idx:c})).reverse().map(({round:a,idx:c})=>{const m=n.memberIds.map(L=>{var Dt;const Y=((Dt=a.scores)==null?void 0:Dt[L])??0;return`<td class="${Y>0?"score-pos":Y<0?"score-neg":""}">${Y}</td>`}).join(""),h=c===o,P=d&&A===c;return`
        <tr class="${P?"is-editing-round":""}">
          <td class="round-label">V${c+1}${h?" · mới":""}</td>
          ${m}
          <td class="round-actions">
            ${h?`<button type="button" class="btn btn-ghost btn-sm" data-edit-round="${c}">${P?"Đang sửa":"Sửa"}</button>`:""}
            <button type="button" class="btn btn-danger btn-sm" data-del-round="${c}">Xóa</button>
          </td>
        </tr>`}).join(""),$=n.memberIds.map(a=>{var h;const c=((h=n.totals)==null?void 0:h[a])??0;return`<td class="${c>0?"score-pos":c<0?"score-neg":""}">${c}</td>`}).join("");(Object.keys(N).length===0||!n.memberIds.every(a=>a in N))&&st(n.memberIds,(p==null?void 0:p.scores)||null),C>=n.memberIds.length&&(C=n.memberIds.length-1),C<0&&(C=0);const u=n.memberIds.map(a=>{var m;const c=p?((m=p.scores)==null?void 0:m[a])??0:N[a]!==void 0&&N[a]!==""?N[a]:"";return`
      <label class="score-input">
        <span>${v(r(a))}</span>
        <input type="number" name="score-${a}" step="1" inputmode="numeric" placeholder="0" value="${v(String(c))}" />
      </label>`}).join(""),_=n.memberIds[C],H=N[_]!==void 0&&N[_]!==""?N[_]:p?String(((M=p.scores)==null?void 0:M[_])??""):"",z=C===n.memberIds.length-1,Q=n.memberIds.map((a,c)=>{const m=N[a]!==void 0&&N[a]!=="";return`<span class="step-dot ${c===C?"is-current":""} ${m?"is-filled":""}" title="${v(r(a))}"></span>`}).join(""),tt=n.memberIds.map((a,c)=>{const m=N[a],h=m!==void 0&&m!==""?m:"·";return`<span class="step-preview__item ${c===C?"is-current":""}">${v(r(a))}: <strong>${v(String(h))}</strong></span>`}).join(""),B=`
            <p class="muted small tip">Enter để chuyển ô / lưu. Ô trống = 0. Không lưu nếu tất cả là 0.</p>
            <div class="score-inputs">${u}</div>`,D=`
            <p class="muted small tip">Nhập lần lượt từng người · ${C+1}/${n.memberIds.length}</p>
            <div class="step-dots" aria-hidden="true">${Q}</div>
            <div class="step-card">
              <div class="step-card__name">${v(r(_))}</div>
              <label class="step-card__input">
                <span class="sr-only">Điểm ${v(r(_))}</span>
                <input type="number" name="score-step" step="1" inputmode="numeric" placeholder="0" value="${v(String(H))}" />
              </label>
            </div>
            <div class="step-preview muted small">${tt}</div>`,lt=J?`
      <form id="rename-form" class="row-form session-rename">
        <label class="grow">
          <span class="sr-only">Tên phiên</span>
          <input name="title" type="text" maxlength="60" placeholder="Phiên không tên" value="${v(n.title||"")}" />
        </label>
        <button type="submit" class="btn btn-primary btn-sm">Lưu</button>
        <button type="button" class="btn btn-ghost btn-sm" id="cancel-rename">Huỷ</button>
      </form>`:pt("session",v(n.title||"Phiên không tên"));t.innerHTML=`
    <section class="panel">
      <div class="panel-header panel-header--row">
        <button type="button" class="btn btn-ghost" id="back-sessions">← Danh sách</button>
        <div class="btn-row">
          ${J?"":'<button type="button" class="btn btn-ghost btn-sm" id="rename-session">Đổi tên</button>'}
          <button type="button" class="btn btn-danger btn-sm" id="delete-session">Xóa phiên</button>
        </div>
      </div>
      ${lt}
      <p class="muted small">${bt(n.createdAt)} · ${n.rounds.length} vòng</p>

      <div class="rank-strip" aria-label="Tổng điểm">${b}</div>

      <div class="layout-split">
        <div class="layout-split__aside">
          <form id="round-form" class="stack-form score-entry ${d?"score-entry--edit":""}">
            <h3 class="subhead">${d?`Sửa vòng ${A+1}`:"Thêm vòng"}</h3>
            <div class="tabs entry-mode-tabs" role="tablist" aria-label="Cách nhập điểm">
              <button type="button" class="tab ${U==="all"?"is-active":""}" role="tab" aria-selected="${U==="all"}" data-entry-mode="all">Tất cả</button>
              <button type="button" class="tab ${U==="step"?"is-active":""}" role="tab" aria-selected="${U==="step"}" data-entry-mode="step">Từng người</button>
            </div>
            ${U==="step"?D:B}
            <p id="round-error" class="form-error" hidden></p>
            <div class="btn-row">
              ${U==="step"&&C>0?'<button type="button" class="btn btn-ghost" id="step-prev">← Người trước</button>':""}
              ${U==="step"&&!z?`<button type="button" class="btn btn-primary ${C===0?"btn-block":""}" id="step-next">Tiếp →</button>`:`<button type="submit" class="btn btn-primary ${d||U==="all"||C===0?d?"":"btn-block":""}">
                ${d?"Xác nhận sửa":"Thêm vòng &amp; lưu"}
              </button>`}
              ${d?'<button type="button" class="btn btn-ghost" id="cancel-edit-round">Huỷ</button>':""}
            </div>
          </form>
        </div>
        <div class="layout-split__main">
          <div class="table-wrap">
            <table class="score-table">
              <thead>
                <tr>
                  <th></th>
                  ${f}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${I||`<tr><td colspan="${n.memberIds.length+2}" class="empty">Chưa có vòng nào.</td></tr>`}
              </tbody>
              ${n.rounds.length?`<tfoot>
                      <tr class="score-totals">
                        <th scope="row">Tổng</th>
                        ${$}
                        <td></td>
                      </tr>
                    </tfoot>`:""}
            </table>
          </div>
        </div>
      </div>
    </section>
  `;const E=t.querySelector("#round-form"),ot=t.querySelector("#round-error"),l=a=>{ot&&(ot.hidden=!1,ot.textContent=a)};function g(a){const c=String(a??"").trim();if(c==="")return{ok:!0,value:0,empty:!0};const m=Number(c);return!Number.isFinite(m)||!Number.isInteger(m)?{ok:!1,value:0,empty:!1}:{ok:!0,value:m,empty:!1}}function S(){if(!E||U!=="step")return!0;const a=E.querySelector('input[name="score-step"]'),c=(a==null?void 0:a.value)??"",m=g(c);return m.ok?(N[_]=m.empty?"":String(m.value),!0):(l("Điểm phải là số nguyên hợp lệ."),!1)}function T(){if(!E)return null;const a={};if(U==="step"){if(!S())return null;for(const c of n.memberIds){const m=g(N[c]??"");if(!m.ok)return l("Điểm phải là số nguyên hợp lệ."),null;a[c]=m.value}}else{const c=new FormData(E);for(const m of n.memberIds){const h=g(String(c.get(`score-${m}`)??""));if(!h.ok)return l("Điểm phải là số nguyên hợp lệ."),null;a[m]=h.value,N[m]=h.empty?"":String(h.value)}}return n.memberIds.every(c=>a[c]===0)?(l("Không lưu vòng toàn 0 — nhập điểm ít nhất một người."),null):a}function q(a){if(d&&A!==null){const m=A+1;if(!confirm(`Xác nhận sửa điểm vòng ${m}?`))return;const{ok:h}=j(P=>{const L=P.scoreSessions.find(Y=>Y.id===n.id);!L||!L.rounds[A]||(L.rounds[A]={scores:a},L.totals=ut(L.rounds,L.memberIds),L.updatedAt=V())});if(!h)return;A=null,st(n.memberIds),k(`Đã sửa vòng ${m}.`),s.onChange();return}const{ok:c}=j(m=>{const h=m.scoreSessions.find(P=>P.id===n.id);h&&(h.rounds.push({scores:a}),h.totals=ut(h.rounds,h.memberIds),h.updatedAt=V())});c&&(st(n.memberIds),k("Đã thêm vòng."),s.onChange())}if(E&&!J)if(U==="all")me(E),queueMicrotask(()=>yt(E,'input[type="number"]'));else{const a=E.querySelector('input[name="score-step"]');queueMicrotask(()=>{a==null||a.focus(),a==null||a.select()}),a==null||a.addEventListener("keydown",c=>{if(c.key==="Enter"){if(c.preventDefault(),z){E.requestSubmit();return}S()&&(C+=1,s.onChange())}})}G(t,"click","[data-entry-mode]",(a,c)=>{const m=c.getAttribute("data-entry-mode");if(!(m!=="all"&&m!=="step")){if(U==="step")S();else if(E){const h=new FormData(E);for(const P of n.memberIds)N[P]=String(h.get(`score-${P}`)??"").trim()}U=m,m==="step"&&(C=0),s.onChange()}}),(F=t.querySelector("#step-next"))==null||F.addEventListener("click",()=>{S()&&C<n.memberIds.length-1&&(C+=1,s.onChange())}),(et=t.querySelector("#step-prev"))==null||et.addEventListener("click",()=>{S()&&C>0&&(C-=1,s.onChange())}),J&&(queueMicrotask(()=>yt(t,'#rename-form input[name="title"]')),(Z=t.querySelector("#rename-form"))==null||Z.addEventListener("submit",a=>{a.preventDefault();const c=new FormData(a.target),m=String(c.get("title")||"").trim(),{ok:h}=j(P=>{const L=P.scoreSessions.find(Y=>Y.id===n.id);L&&(L.title=m,L.updatedAt=V())});h&&(J=!1,k(m?"Đã đổi tên phiên.":"Đã bỏ tên phiên."),s.onChange())}),(at=t.querySelector("#cancel-rename"))==null||at.addEventListener("click",()=>{J=!1,s.onChange()})),(W=t.querySelector("#back-sessions"))==null||W.addEventListener("click",()=>{A=null,J=!1,st(n.memberIds),s.navigate("#/scores")}),(ht=t.querySelector("#rename-session"))==null||ht.addEventListener("click",()=>{J=!0,s.onChange()}),(Lt=t.querySelector("#delete-session"))==null||Lt.addEventListener("click",()=>{const a=n.title||"Phiên không tên";if(!confirm(`Xóa “${a}” và toàn bộ vòng điểm?`))return;const{ok:c}=j(m=>{m.scoreSessions=m.scoreSessions.filter(h=>h.id!==n.id)});c&&(A=null,J=!1,k("Đã xóa phiên."),s.navigate("#/scores"))}),(Et=t.querySelector("#cancel-edit-round"))==null||Et.addEventListener("click",()=>{A=null,st(n.memberIds),s.onChange()}),G(t,"click","[data-edit-round]",(a,c)=>{const m=Number(c.getAttribute("data-edit-round"));if(m!==o){k("Chỉ sửa được vòng vừa rồi.","err");return}A=m;const h=n.rounds[m];st(n.memberIds,(h==null?void 0:h.scores)||null),s.onChange()}),G(t,"click","[data-del-round]",(a,c)=>{const m=Number(c.getAttribute("data-del-round"));if(!confirm(`Xóa vòng ${m+1}?`))return;const{ok:h}=j(P=>{const L=P.scoreSessions.find(Y=>Y.id===n.id);L&&(L.rounds.splice(m,1),L.totals=ut(L.rounds,L.memberIds),L.updatedAt=V())});h&&(A===m?A=null:A!==null&&A>m&&(A-=1),st(n.memberIds),k("Đã xóa vòng."),s.onChange())}),E==null||E.addEventListener("submit",a=>{a.preventDefault();const c=T();c&&q(c)})}const $e=new Intl.NumberFormat("vi-VN");function X(t){return`${$e.format(t)} ₫`}function wt(t){const e=String(t).replace(/[^\d]/g,"");if(!e)return null;const n=Number(e);return Number.isFinite(n)?n:null}let O=null,R="open";const y={direction:"owe",member:"",amount:"",note:""},Se=[1e4,2e4,5e4,1e5,2e5,5e5];let dt=!1;function ke(){O=null,R="open",y.direction="owe",y.member="",y.amount="",y.note="",dt=!1}function mt(t){if(O=t,t){const e=K().debtNotes.find(n=>n.id===t);e&&(y.member=e.memberId,y.direction=e.direction==="owed"?"owed":"owe",y.amount=String(e.amount),y.note=e.note||"")}}function It(t,e){let n=0;for(const s of e)s.status!=="open"||s.memberId!==t||(n+=s.direction==="owed"?s.amount:-s.amount);return n}function we(t,e,n=null){var E,ot;const s=K();if(n){if(!s.debtNotes.some(g=>g.id===n)){e.navigate("#/debts");return}O!==n&&mt(n)}const i=O?s.debtNotes.find(l=>l.id===O):null,r=St(s.members),o=l=>r.get(l)||"?",d=vt(s.debtNotes),p=R==="all"?d:d.filter(l=>l.status===R),w=d.filter(l=>l.status==="open").length,b=d.filter(l=>l.status==="paid").length,{myOwe:f,theyOwe:I}=zt(s.debtNotes,s.members),$=[...s.members].sort((l,g)=>l.name.localeCompare(g.name,"vi",{sensitivity:"base"}));!y.member&&$.length===1&&(y.member=$[0].id);const u=(i==null?void 0:i.memberId)||y.member,_=u?o(u):"",H=u?It(u,s.debtNotes):0,z=(i==null?void 0:i.direction)||y.direction,Q=i?String(i.amount):y.amount,tt=i?i.note||"":y.note;t.innerHTML=`
    <section class="panel debt-panel">
      ${pt("debts","Nợ tiền")}
      <p class="muted">Ghi nhanh khi thiếu tiền lẻ — nhiều giao dịch liên tục với từng người.</p>

      <div class="summary-row">
        <div class="summary-chip net-neg">
          <span class="summary-chip__label">Tôi đang nợ</span>
          <strong>${X(f)}</strong>
        </div>
        <div class="summary-chip net-pos">
          <span class="summary-chip__label">Được nợ lại</span>
          <strong>${X(I)}</strong>
        </div>
      </div>

      ${$.length===0?'<p class="callout">Thêm thành viên trước — <a class="inline-link" href="#/members">sang tab Thành viên</a>, rồi quay lại ghi nợ lúc chơi.</p>':`
      <h3 class="subhead">Chọn người</h3>
      <div class="person-grid" role="group" aria-label="Chọn người">
        ${$.map(l=>{const g=It(l.id,s.debtNotes),S=u===l.id?"is-active":"",T=g>0?"net-pos":g<0?"net-neg":"net-zero",q=g===0?"Hòa":g>0?`+${X(g)}`:X(g);return`
            <button type="button" class="person-chip ${S}" data-pick-person="${l.id}" aria-pressed="${u===l.id}">
              <span class="person-chip__name">${v(l.name)}</span>
              <span class="person-chip__net ${T}">${q}</span>
            </button>`}).join("")}
      </div>

      <form id="debt-quick" class="debt-composer ${u?"is-ready":""}">
        <div class="debt-composer__head">
          <div>
            <div class="debt-composer__title">
              ${i?"Sửa giao dịch":u?`Ghi với ${v(_)}`:"Chọn người để ghi"}
            </div>
            ${u&&!i?`<div class="muted small">Số dư: ${H===0?"hòa":H>0?`${v(_)} đang nợ tôi ${X(H)}`:`tôi nợ ${v(_)} ${X(Math.abs(H))}`}</div>`:""}
          </div>
          ${u&&H!==0&&!i?'<button type="button" class="btn btn-ghost btn-sm" id="settle-btn">Tất toán</button>':""}
        </div>

        <div class="direction-toggle" role="radiogroup" aria-label="Loại nợ">
          <label class="direction-opt">
            <input type="radio" name="direction" value="owe" ${z==="owe"?"checked":""} ${u?"":"disabled"} />
            <span>Tôi nợ họ</span>
          </label>
          <label class="direction-opt">
            <input type="radio" name="direction" value="owed" ${z==="owed"?"checked":""} ${u?"":"disabled"} />
            <span>Họ nợ tôi</span>
          </label>
        </div>

        <div class="amount-chips" aria-label="Số nhanh">
          ${Se.map(l=>`<button type="button" class="chip" data-chip="${l}" ${u?"":"disabled"}>${X(l).replace(" ₫","")}</button>`).join("")}
          <button type="button" class="chip chip-clear" data-chip="0" ${u?"":"disabled"}>Xóa số</button>
        </div>

        <label class="amount-field">
          Số tiền (VND)
          <input name="amount" type="text" inputmode="numeric" placeholder="50.000" required value="${v(Q)}" ${u?"":"disabled"} />
        </label>

        <details class="note-details" ${tt?"open":""}>
          <summary>Ghi chú (tuỳ chọn)</summary>
          <input name="note" type="text" placeholder="VD: thiếu tiền lẻ ván 3" maxlength="120" value="${v(tt)}" ${u?"":"disabled"} />
        </details>

        <p id="debt-error" class="form-error" hidden></p>

        <div class="btn-row">
          <button type="submit" class="btn btn-primary btn-block" ${u?"":"disabled"}>
            ${i?"Xác nhận sửa":"Ghi giao dịch"}
          </button>
          ${i?'<button type="button" class="btn btn-ghost" id="cancel-edit">Huỷ</button>':""}
        </div>
      </form>`}

      <div class="tabs" role="tablist" aria-label="Lọc giao dịch">
        <button type="button" class="tab ${R==="open"?"is-active":""}" role="tab" aria-selected="${R==="open"}" data-filter="open">Còn nợ (${w})</button>
        <button type="button" class="tab ${R==="paid"?"is-active":""}" role="tab" aria-selected="${R==="paid"}" data-filter="paid">Đã trả (${b})</button>
        <button type="button" class="tab ${R==="all"?"is-active":""}" role="tab" aria-selected="${R==="all"}" data-filter="all">Tất cả</button>
      </div>

      <ul class="list" id="debt-list">
        ${p.length===0?`<li class="empty">Chưa có giao dịch${R==="open"?" còn nợ":""}.</li>`:p.map(l=>`
              <li class="list-item list-item--stack" data-id="${l.id}">
                <div class="list-item__main">
                  <div class="list-item__name">${v(jt(l,o))}</div>
                  <div class="amount">${X(l.amount)}</div>
                  <div class="muted small">
                    ${Ut(l.direction)}
                    ${Zt(l.status)}
                    ${bt(l.updatedAt)}
                    ${l.note?` · ${v(l.note)}`:""}
                  </div>
                </div>
                <div class="list-item__actions">
                  <button type="button" class="btn btn-ghost" data-action="edit">Sửa</button>
                  <button type="button" class="btn btn-ghost" data-action="toggle">
                    ${l.status==="paid"?"Mở lại":"Đã trả"}
                  </button>
                  <button type="button" class="btn btn-danger" data-action="delete">Xóa</button>
                </div>
              </li>`).join("")}
      </ul>
    </section>
  `;const B=t.querySelector("#debt-quick"),D=t.querySelector('#debt-quick input[name="amount"]');t.querySelector('#debt-quick input[name="note"]');const lt=()=>{if(!B||O)return;const l=new FormData(B);y.direction=l.get("direction")==="owed"?"owed":"owe",y.amount=String(l.get("amount")||""),y.note=String(l.get("note")||"")};B==null||B.addEventListener("change",lt),B==null||B.addEventListener("input",lt),dt&&D&&(dt=!1,queueMicrotask(()=>D.focus())),D==null||D.addEventListener("blur",()=>{const l=wt(D.value);l!==null&&l>0&&(D.value=X(l).replace(" ₫",""),O||(y.amount=D.value))}),G(t,"click","[data-pick-person]",(l,g)=>{const S=g.getAttribute("data-pick-person");S&&(O=null,y.member=S,dt=!0,e.navigate("#/debts"))}),G(t,"click","[data-chip]",(l,g)=>{if(!u||!D)return;const S=Number(g.getAttribute("data-chip"));if(S===0){D.value="",O||(y.amount=""),D.focus();return}const T=wt(D.value)||0,q=T>0?T+S:S;D.value=X(q).replace(" ₫",""),O||(y.amount=D.value)}),G(t,"click","[data-filter]",(l,g)=>{lt(),R=g.getAttribute("data-filter"),e.onChange()}),(E=t.querySelector("#cancel-edit"))==null||E.addEventListener("click",()=>{O=null,e.navigate("#/debts")}),(ot=t.querySelector("#settle-btn"))==null||ot.addEventListener("click",()=>{if(!u)return;const l=o(u),g=It(u,K().debtNotes);if(g===0)return;const S=g>0?`Tất toán với ${l}? Họ đang nợ bạn ${X(g)} — đánh dấu hết giao dịch mở.`:`Tất toán với ${l}? Bạn đang nợ họ ${X(Math.abs(g))} — đánh dấu hết giao dịch mở.`;if(!confirm(S))return;const{ok:T}=j(q=>{const M=V();for(const F of q.debtNotes)F.memberId===u&&F.status==="open"&&(F.status="paid",F.updatedAt=M)});T&&(k(`Đã tất toán với ${l}.`),e.onChange())}),B==null||B.addEventListener("submit",l=>{l.preventDefault();const g=t.querySelector("#debt-error"),S=Z=>{g&&(g.hidden=!1,g.textContent=Z)};if(!u)return S("Chọn người trước.");const T=new FormData(B),q=T.get("direction")==="owed"?"owed":"owe",M=wt(String(T.get("amount")||"")),F=String(T.get("note")||"").trim();if(M===null||M<=0)return S("Nhập số tiền hợp lệ.");if(O){if(!confirm("Xác nhận sửa giao dịch này?"))return;const{ok:Z}=j(at=>{const W=at.debtNotes.find(ht=>ht.id===O);W&&(W.memberId=u,W.direction=q,W.amount=M,W.note=F,W.updatedAt=V())});if(!Z)return;O=null,y.direction=q,y.member=u,y.amount="",y.note="",k("Đã sửa giao dịch."),e.navigate("#/debts");return}const{ok:et}=j(Z=>{Z.debtNotes.push(Kt({memberId:u,direction:q,amount:M,note:F}))});et&&(y.member=u,y.direction=q,y.amount="",y.note="",k(q==="owe"?`Đã ghi: tôi nợ ${o(u)} ${X(M)}`:`Đã ghi: ${o(u)} nợ tôi ${X(M)}`),dt=!0,e.onChange())}),G(t,"click","#debt-list button[data-action]",(l,g)=>{var q;const S=(q=g.closest("[data-id]"))==null?void 0:q.getAttribute("data-id");if(!S)return;const T=g.getAttribute("data-action");if(T==="edit"){mt(S),e.navigate(`#/debts/${S}`);return}if(T==="toggle"){let M=null;const{ok:F}=j(et=>{const Z=et.debtNotes.find(at=>at.id===S);Z&&(Z.status=Z.status==="paid"?"open":"paid",Z.updatedAt=V(),M=Z.status)});if(!F)return;k(M==="paid"?"Đã trả xong giao dịch.":"Đã mở lại giao dịch."),e.onChange();return}if(T==="delete"){if(!confirm("Xóa giao dịch này?"))return;const{ok:M}=j(F=>{F.debtNotes=F.debtNotes.filter(et=>et.id!==S)});if(!M)return;O===S&&(O=null),k("Đã xóa giao dịch."),e.navigate("#/debts")}})}let nt="scores";function Ie(){nt="scores"}function Mt(){he(),ke(),be(),Ie()}function Ae(t,e){var d,p,w;const n=K(),s=St(n.members),i=b=>s.get(b)||"?",r=vt(n.scoreSessions),o=vt(n.debtNotes);t.innerHTML=`
    <section class="panel">
      ${pt("history","Lịch sử")}
      <p class="muted">Xem lại, mở chi tiết hoặc dọn dữ liệu máy này.</p>
      <div class="tabs" role="tablist" aria-label="Loại lịch sử">
        <button type="button" class="tab ${nt==="scores"?"is-active":""}" role="tab" aria-selected="${nt==="scores"}" aria-controls="history-panel" id="tab-scores" data-tab="scores">Phiên điểm (${r.length})</button>
        <button type="button" class="tab ${nt==="debts"?"is-active":""}" role="tab" aria-selected="${nt==="debts"}" aria-controls="history-panel" id="tab-debts" data-tab="debts">Nợ tiền (${o.length})</button>
      </div>

      <div class="tab-panel" id="history-panel" role="tabpanel" aria-labelledby="${nt==="scores"?"tab-scores":"tab-debts"}">
        ${nt==="scores"?r.length===0?'<p class="empty">Chưa có phiên điểm. <a class="inline-link" href="#/scores">Tạo phiên mới</a></p>':`<ul class="list">${r.map(b=>{const f=b.memberIds.map($=>i($)).join(", "),I=b.memberIds.map($=>{var u;return`${i($)}: ${((u=b.totals)==null?void 0:u[$])??0}`}).join(" · ");return`
                    <li class="list-item list-item--stack" data-score-id="${b.id}">
                      <div>
                        <div class="list-item__name">${v(b.title||"Phiên không tên")}</div>
                        <div class="muted small">${bt(b.updatedAt)} · ${v(f)}</div>
                        <div class="muted small">${v(I)}</div>
                      </div>
                      <div class="list-item__actions">
                        <button type="button" class="btn btn-ghost" data-action="open-score">Chi tiết</button>
                        <button type="button" class="btn btn-danger" data-action="del-score">Xóa</button>
                      </div>
                    </li>`}).join("")}</ul>`:o.length===0?'<p class="empty">Chưa có ghi nợ. <a class="inline-link" href="#/debts">Ghi giao dịch</a></p>':`<ul class="list">${o.map(b=>`
                    <li class="list-item list-item--stack" data-debt-id="${b.id}">
                      <div>
                        <div class="list-item__name">${v(jt(b,i))}</div>
                        <div class="amount">${X(b.amount)}</div>
                        <div class="muted small">
                          ${Ut(b.direction)}
                          ${Zt(b.status)}
                          ${bt(b.updatedAt)}
                          ${b.note?` · ${v(b.note)}`:""}
                        </div>
                      </div>
                      <div class="list-item__actions">
                        <button type="button" class="btn btn-ghost" data-action="open-debt">Chi tiết</button>
                        <button type="button" class="btn btn-danger" data-action="del-debt">Xóa</button>
                      </div>
                    </li>`).join("")}</ul>`}
      </div>

      <div class="data-tools">
        <h3 class="subhead">Dữ liệu máy này</h3>
        <p class="muted small">Export trước khi đổi máy hoặc xoá sạch.</p>
        <div class="btn-row wrap">
          <button type="button" class="btn btn-primary" id="export-btn">Export JSON</button>
          <label class="btn btn-ghost file-btn">
            Import JSON
            <input type="file" id="import-file" accept="application/json,.json" hidden />
          </label>
          <button type="button" class="btn btn-danger" id="wipe-btn">Xóa toàn bộ data</button>
        </div>
      </div>
    </section>
  `,G(t,"click","[data-tab]",(b,f)=>{nt=f.getAttribute("data-tab"),e.onChange()}),G(t,"click","#history-panel button[data-action]",(b,f)=>{var _,H;const I=f.getAttribute("data-action"),$=(_=f.closest("[data-score-id]"))==null?void 0:_.getAttribute("data-score-id"),u=(H=f.closest("[data-debt-id]"))==null?void 0:H.getAttribute("data-debt-id");if(I==="open-score"&&$){e.navigate(`#/scores/${$}`);return}if(I==="del-score"&&$){if(!confirm("Xóa phiên điểm này?"))return;const{ok:z}=j(Q=>{Q.scoreSessions=Q.scoreSessions.filter(tt=>tt.id!==$)});if(!z)return;k("Đã xóa phiên."),e.onChange();return}if(I==="open-debt"&&u){mt(u),e.navigate(`#/debts/${u}`);return}if(I==="del-debt"&&u){if(!confirm("Xóa ghi nợ này?"))return;const{ok:z}=j(Q=>{Q.debtNotes=Q.debtNotes.filter(tt=>tt.id!==u)});if(!z)return;k("Đã xóa ghi nợ."),e.onChange()}}),(d=t.querySelector("#export-btn"))==null||d.addEventListener("click",()=>{ce(),k("Đã tải file backup.")}),(p=t.querySelector("#import-file"))==null||p.addEventListener("change",async b=>{var H;const f=b.target,I=(H=f.files)==null?void 0:H[0];if(!I)return;const $=await I.text(),u=ae($);if(!u.ok){k(u.error,"err"),f.value="";return}if(!confirm("Import sẽ GHI ĐÈ toàn bộ data hiện tại. Tiếp tục?")){f.value="";return}if(!le(u.store).ok){f.value="";return}Mt(),qt(),mt(null),u.warnings.length?k(`Đã import — bỏ qua ${u.warnings.join(", ")}.`,"err"):k("Đã import data."),f.value="",e.navigate("#/history")}),(w=t.querySelector("#wipe-btn"))==null||w.addEventListener("click",()=>{confirm("XOÁ TOÀN BỘ thành viên, phiên điểm và ghi nợ trên máy này?")&&confirm("Xác nhận lần nữa — không hoàn tác được trừ khi bạn đã export.")&&(re(),Mt(),qt(),mt(null),k("Đã xoá toàn bộ data."),e.navigate("#/members"))})}const ct=document.getElementById("view");let Ot=null;function Ce(){const t=location.hash.replace(/^#\/?/,"").split("/").filter(Boolean),e=t[0]||"members",n=t[1]||null;return["members","scores","debts","history"].includes(e)?{route:e,param:n}:{route:"members",param:null}}function Ne(t){document.querySelectorAll(".app-nav a").forEach(e=>{const s=e.getAttribute("data-route")===t;e.classList.toggle("is-active",s),e.setAttribute("aria-current",s?"page":"false")})}function _e(t){location.hash!==t?location.hash=t:ft()}function ft(){const{route:t,param:e}=Ce(),n=e?`${t}/${e}`:t,s=n!==Ot;Ot=n,Ne(t),document.title=Jt[t]||"Score Deck",s&&window.scrollTo(0,0);const i={onChange:ft,navigate:_e};t==="members"?pe(ct,i):t==="scores"?ge(ct,i,e):t==="debts"?we(ct,i,e):Ae(ct,i),s&&queueMicrotask(()=>{const r=ct.querySelector(".page-title h2, h2");r==null||r.focus({preventScroll:!0})})}window.addEventListener("hashchange",ft);se(ft);window.addEventListener("score-deck:storage-error",t=>{const e=t instanceof CustomEvent&&typeof t.detail=="string"?t.detail:"Không lưu được dữ liệu.";k(e,"err")});location.hash?ft():location.hash="#/members";
