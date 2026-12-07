/**
 * 실행 중인 앱의 API 를 처음부터 끝까지 호출한다. 실제 서비스가 아니라 로컬 대역 서버에만 쓴다(README 의 "검사" 참고).
 * 기록 흐름과 함께 비로그인·교사·관리자의 권한을 직접 호출로 확인한다.
 */
const B='http://localhost:3100'; let jar={};
const call=async(m,p,body)=>{const r=await fetch(B+p,{method:m,redirect:'manual',headers:{'Content-Type':'application/json',cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')},body:body?JSON.stringify(body):undefined});for(const c of r.headers.getSetCookie()){const [kv]=c.split(';');const i=kv.indexOf('=');jar[kv.slice(0,i)]=kv.slice(i+1)}const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=null}return{s:r.status,j,loc:r.headers.get('location')}};
let failed=0;const ok=(n,c,x)=>{if(!c)failed++;console.log(c?'PASS':'FAIL',n,c?'':JSON.stringify(x)?.slice(0,300))};
let r=await call('GET','/api/students');ok('로그인 전 401',r.s===401,r);
r=await call('GET','/students');ok('로그인 전 화면은 /login 이동',r.s===307&&r.loc.endsWith('/login'),r);
r=await call('POST','/api/auth/login',{login:'teacher@example.com',password:'x'});ok('틀린 비밀번호 401',r.s===401,r);
r=await call('POST','/api/auth/login',{login:'teacher@example.com',password:'local-only'});ok('로그인',r.s===200,r);
for(const s of (await call('GET','/api/students')).j.students)if(!s.is_sample)await call('DELETE','/api/students/'+s.id);
r=await call('POST','/api/sample');ok('예시 데이터',r.s===200,r);
r=await call('POST','/api/sample');ok('예시 데이터 반복',r.s===200,r);
r=await call('GET','/api/records');ok('예시 기록 7건',r.j?.records?.length===7,r);
const base={disability:'id',school_level:'middle',communication:'limited'};
r=await call('POST','/api/students',{...base,alias:'초록이'});ok('학생 추가',r.s===200,r);const sid=r.j?.student?.id;
r=await call('POST','/api/students',{...base,alias:'초록이'});ok('별칭 중복 409',r.s===409,r);
r=await call('POST','/api/students',{...base,alias:'김철수'});ok('이름 의심 별칭 경고',r.j?.code==='name_suspect',r);
r=await call('PUT','/api/students/'+sid,{...base,alias:'초록'});ok('학생 수정',r.j?.student?.alias==='초록',r);
r=await call('POST','/api/analyze',{student_id:sid,text:'보호자 010-1234-5678 에게 전화한 뒤 울었다'});ok('전화번호 차단 422',r.s===422,r);
r=await call('POST','/api/analyze',{student_id:sid,text:'짧음'});ok('짧은 글 400',r.s===400,r);
r=await call('POST','/api/analyze',{student_id:sid,text:'AI장애 상황에서 초록이 소리를 질렀다'});ok('AI 장애 503',r.s===503&&r.j.code==='ai_unavailable',r);
r=await call('POST','/api/analyze',{student_id:sid,text:'초록이 받아쓰기를 하자 책상 밑으로 들어갔다'});ok('AI 초안(전략 걸러짐·확신 하향)',r.s===200&&r.j.draft.confidence==='medium'&&r.j.draft.strategy_ids.join()==='fct,choice',r);
const d=r.j?.draft;const {setting_event,antecedent,behavior,consequence,place,frequency,duration_min,intensity,...an}=d;
const payload={record:{student_id:sid,occurred_at:new Date(Date.now()-3600e3).toISOString(),raw_text:'초록이 받아쓰기',setting_event,antecedent,behavior,consequence,place,frequency,duration_min,intensity},analysis:{...an,source:'ai',ai_draft:d,teacher_note:''}};
r=await call('POST','/api/records',{...payload,record:{...payload.record,antecedent:''}});ok('A 누락 400',r.s===400,r);
r=await call('POST','/api/records',payload);ok('기록 저장',r.s===200&&r.j.id,r);const rid=r.j?.id;
r=await call('PUT','/api/records/'+rid,{...payload,analysis:{...payload.analysis,function:'attention',strategy_ids:['ncr']}});ok('기록 수정',r.s===200,r);
r=await call('GET','/api/records/'+rid);ok('초안 보존',r.j?.record?.function==='attention'&&r.j.record.ai_draft.function==='escape',r);
const month=new Date(Date.now()+9*3600e3-3600e3).toISOString().slice(0,7);const q=`?student_id=${sid}&month=${month}`;
r=await call('GET','/api/reports'+q);ok('통계',r.j?.stats?.records===1&&r.j.report===null,r);
r=await call('POST','/api/reports',{student_id:sid,month});ok('보고서 생성',r.j?.report?.source==='ai',r);
r=await call('GET','/api/reports'+q);ok('다시 읽어도 최신',r.j?.stale===false,r);
r=await call('PUT','/api/reports',{student_id:sid,month,narrative:'고친 글'});ok('보고서 수정',r.j?.report?.source==='edited',r);
const mine=jar;jar={};await call('POST','/api/auth/login',{login:'other@example.com',password:'local-only'});
r=await call('GET','/api/records/'+rid);ok('다른 교사 조회 404',r.s===404,r);
r=await call('PUT','/api/records/'+rid,payload);ok('다른 교사 수정 404',r.s===404,r);
r=await call('DELETE','/api/students/'+sid);ok('다른 교사 삭제 404',r.s===404,r);
jar=mine;r=await call('DELETE','/api/records/'+rid);ok('기록 삭제',r.s===200,r);
r=await call('GET','/api/reports'+q);ok('삭제 뒤 보고서 오래됨 표시',r.j?.stale===true,r);
r=await call('DELETE','/api/students/'+sid);ok('학생 삭제',r.s===200,r);

// --- 계정 관리 권한 ---
const login=async(login,password='local-only')=>{jar={};return call('POST','/api/auth/login',{login,password})};
const P='/api/admin/users';const known='00000000-0000-4000-8000-00000000000b';const adminId='00000000-0000-4000-8000-00000000000c';
const tag=[...Date.now().toString()].map(d=>'abcdefghij'[d]).join('');const id1='t'+tag, id2='s'+tag;
for(const [who,expected] of [[null,401],['teacher@example.com',403]]){
  jar={};if(who)await login(who);const n=who?'교사':'비로그인';
  ok(`${n} 목록 ${expected}`,(await call('GET',P)).s===expected);
  ok(`${n} 생성 ${expected}`,(await call('POST',P,{login:'hacker01'})).s===expected);
  for(const action of ['reset','disable','enable'])ok(`${n} ${action} ${expected}`,(await call('POST',`${P}/${known}`,{action})).s===expected);
  r=await call('GET','/admin');ok(`${n} 관리자 화면 차단`,r.s===307,r);
}
await login('admin@example.com');
r=await call('GET',P);ok('관리자 목록',r.s===200&&r.j.accounts.length>=3,r);
ok('목록에 비밀번호·이메일 원문 구조 없음',!/password":"|app_metadata/.test(JSON.stringify(r.j)));
r=await call('GET','/api/students');ok('관리자에게 다른 교사의 학생이 보이지 않음',r.s===200&&r.j.students.length===0,r);
ok('한글 아이디 거부',(await call('POST',P,{login:'김민수'})).s===400);
r=await call('POST',P,{login:id1,role:'admin',app_metadata:{role:'admin'}});ok('교사 계정 생성',r.s===200&&r.j.password.length===16,r);const pw=r.j.password;
ok('중복 아이디 409',(await call('POST',P,{login:id1})).s===409);
r=await call('GET',P);const t1=r.j.accounts.find(a=>a.login===id1);ok('요청에 권한을 끼워 넣어도 교사로 생성',t1&&!t1.admin&&t1.mustChange,t1);
for(const action of ['reset','disable'])ok(`관리자 계정 ${action} 거부`,(await call('POST',`${P}/${adminId}`,{action})).s===403);
const admin=jar;
r=await login(id1,pw);ok('새 계정 로그인',r.s===200&&r.j.mustChange===true,r);
r=await call('GET','/api/students');ok('비밀번호를 바꾸기 전에는 API 차단',r.s===403&&r.j.code==='password_change_required',r);
r=await call('GET','/students');ok('비밀번호 변경 화면으로 이동',r.loc?.endsWith('/account'),r);
ok('지금 비밀번호 틀리면 거부',(await call('POST','/api/auth/password',{current:'wrong',next:'new-password-1234'})).s===400);
ok('짧은 새 비밀번호 거부',(await call('POST','/api/auth/password',{current:pw,next:'short'})).s===400);
r=await call('POST','/api/auth/password',{current:pw,next:'new-password-1234'});ok('비밀번호 변경',r.s===200,r);
ok('예전 비밀번호로 로그인 불가',(await login(id1,pw)).s===401);
ok('새 비밀번호로 로그인',(await login(id1,'new-password-1234')).s===200);
ok('변경 뒤 API 사용',(await call('GET','/api/students')).s===200);
const teacher=jar;jar=admin;
ok('사용 중지',(await call('POST',`${P}/${t1.id}`,{action:'disable'})).s===200);
jar=teacher;ok('이미 로그인한 화면도 바로 차단',(await call('GET','/api/students')).s===401);
ok('중지된 계정 로그인 불가',(await login(id1,'new-password-1234')).s===401);
jar=admin;ok('다시 사용',(await call('POST',`${P}/${t1.id}`,{action:'enable'})).s===200);
r=await call('POST',`${P}/${t1.id}`,{action:'reset'});ok('비밀번호 재설정',r.s===200&&r.j.password!==pw,r);
r=await login(id1,r.j.password);ok('재설정 뒤 다시 변경 요구',r.j?.mustChange===true,r);
jar=admin;r=await call('POST',P,{login:id2,shared:true});const sp=r.j.password;
r=await login(id2,sp);ok('시연용 계정은 바로 사용',r.s===200&&r.j.mustChange===false,r);
ok('시연용 계정 비밀번호 변경 거부',(await call('POST','/api/auth/password',{current:sp,next:'new-password-1234'})).s===403);
jar=admin;r=await call('POST',`${P}/${t1.id}`,{action:'share'});const np=r.j?.password;r=await login(id1,np);ok('기존 계정을 시연용으로 지정',r.s===200&&r.j.mustChange===false,r);
jar=admin;ok('전화번호 아이디 거부',(await call('POST',P,{login:'t01012345678'})).s===400);
for(let i=0;i<10;i++)await login(id2,'wrong');ok('10번 틀리면 잠시 차단',(await login(id2,sp)).s===429);
jar=admin;const cross=await fetch(B+P,{method:'POST',headers:{'Content-Type':'application/json',origin:'https://evil.example',cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify({login:'evil01'})});
ok('다른 사이트에서 온 요청 거부',cross.status===403);
console.log(failed?`실패 ${failed}개`:'모두 통과');process.exitCode=failed?1:0;
