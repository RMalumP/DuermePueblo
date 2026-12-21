// Regresiones de la interfaz local: cada caso reproduce un fallo corregido. Uso: node tests/ui-fallos.js [carpeta de capturas]
const {chromium}=require('playwright');
const path=require('path');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/pw-browsers/chromium-1194/chrome-linux/chrome',args:['--no-sandbox']});
  const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
  const errs=[],dir=process.argv[2];
  const nueva=async(w,h)=>{
    const pg=await b.newPage({viewport:{width:w||390,height:h||844}});
    pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.accept());
    await pg.route(/^https?:\/\//,r=>r.abort());
    await pg.goto('file://'+path.resolve(__dirname,'../index.html'));
    await pg.evaluate(()=>{window.montar=(roles,modo,opt)=>{
      OPTIONAL.forEach(([k])=>{cfg.optional[k]=roles.includes(k);});
      Object.assign(cfg,{players:roles.length,mode:modo,narratorEnabled:false,narrator:'none',wolves:roles.filter(r=>/^lobo/.test(r)).length},opt||{});
      startGame();game.assigned.forEach((p,i)=>{p.roles=[roles[i]];p.insignia=false;});game.deck=roles.slice();game.ladronCards=[];game.ladronChosen=true;goToGame();
    };window.paso=t=>{const i=currentStepList().findIndex(s=>s.title===t);game.stepIdx=i;renderStep();return i>=0;};});
    return pg;
  };
  const pg=await nueva(),ev=(f,a)=>pg.evaluate(f,a);

  // Cazador
  await ev(()=>{montar(['lobo','cazador','aldeano','aldeano','aldeano'],1);openSheet(1);act('noche');});
  await pg.click('text=Nadie (sin disparo)');
  ok(await ev(()=>!game.pending.length&&!document.querySelector('.modal-bg.open')),'el Cazador puede no disparar');
  // Deshacer
  await pg.locator('#scr-game >> text=Deshacer').click();
  ok(await ev(()=>game.pending.length===1&&document.getElementById('cazadorModal').classList.contains('open')),'deshacer devuelve la decisión del Cazador');
  await ev(()=>{resolveCazador(null);deshacer();resolveCazador(null);});
  await ev(()=>{montar(['lobo','aldeano','aldeano','aldeano','aldeano'],1);openSheet(0);act('voto');});
  ok(await ev(()=>game.winner&&document.getElementById('winBanner1').classList.contains('show')),'gana la aldea');
  await ev(()=>deshacer());
  ok(await ev(()=>!game.winner&&game.assigned[0].vivo&&!document.getElementById('winBanner1').classList.contains('show')),'deshacer retira la victoria');
  // Marcas únicas
  ok(await ev(()=>{[1,2,3].forEach(i=>{game.sheetTarget=i;act('amor');});[1,2].forEach(i=>{game.sheetTarget=i;act('modelo');});return game.assigned.filter(p=>p.amor).length===2&&game.assigned.filter(p=>p.modelo).length===1;}),'máximo dos enamorados y un Modelo');
  // Rata en modo reparto
  ok(await ev(()=>{montar(['rata','lobo','lobo','aldeano','aldeano','aldeano'],1);openSheet(0);act('noche');const inf=game.infected===1;cycleStep('day');const v1=game.assigned[1].vivo;cycleStep('night');cycleStep('day');return inf&&v1&&!game.assigned[1].vivo;}),'la infección de la Rata mata al amanecer siguiente (modo reparto)');
  // Heredera al linchar desde la ficha
  ok(await ev(()=>{montar(['lobo','heredera','vidente','aldeano','aldeano'],1);openSheet(2);act('voto');return game.assigned[1].roles[0]==='vidente'&&game.lastLynched===2;}),'linchar desde la ficha pregunta a la Heredera');
  // Noche sin resolver
  ok(await ev(()=>{montar(['lobo','vidente','aldeano','aldeano','aldeano'],2);paso('La manada');game.acts.manada=2;paso('El pueblo despierta');nextStep();return game.nightResolved&&!game.assigned[2].vivo&&game.steps[game.stepIdx].action==='despierta';}),'«Siguiente» resuelve la noche en vez de perderla');
  ok(await ev(()=>document.getElementById('stPhase').textContent==='Día 1'&&document.getElementById('g2Day').textContent==='1'),'el primer día es el día 1');
  ok(await ev(()=>{paso('La manada');return !document.querySelector('#extraStepUI .pm');}),'una noche resuelta ya no se edita');
  // Votación
  await ev(()=>{paso('Votación');showVoteModal();});
  for(let i=0;i<4;i++)await pg.locator('#voteBody .vote-row').first().locator('button').last().click();
  ok(await pg.locator('#voteBody .vote-row').first().locator('button').last().isDisabled(),'no hay más votos que votantes');
  await pg.click('text=Nadie es eliminado');
  ok(await ev(()=>!/Abrir la votación/.test(document.getElementById('extraStepUI').textContent)),'solo se vota una vez al día');
  // Volver a la noche anterior
  ok(await ev(()=>{nextStep();nextStep();const n=game.night;prevStep();return n===2&&game.night===1&&game.steps[game.stepIdx].title==='El pueblo se duerme'&&!game.assigned[2].vivo;}),'«Anterior» vuelve al día anterior');
  // Ladrón
  ok(await ev(()=>{montar(['lobo','ladron','aldeano','aldeano','aldeano'],2,{ladronMode:'externo'});game.deck=['lobo','ladron','aldeano','aldeano','aldeano','bruja','aldeano'];game.ladronCards=['bruja','aldeano'];game.ladronChosen=false;chooseLadronExterno(0);return paso('Bruja')&&/Jugador 2/.test(document.getElementById('extraStepUI').textContent);}),'la carta que coge el Ladrón tiene su turno');
  // Fin de partida
  ok(await ev(()=>{montar(['lobo','ninoSalvaje','aldeano','aldeano','aldeano'],1);game.assigned[1].name='<img src=x onerror="window.__x=1">';openSheet(0);act('voto');showFinModal();return !document.querySelector('#finBody .wmd img');}),'el nombre no inyecta HTML en la pantalla final');
  await pg.click('text=Jugar otra vez');
  ok(await ev(()=>document.getElementById('scr-reveal').classList.contains('active')&&!document.querySelector('.modal-bg.open')&&!game.winner),'jugar otra vez reparte de nuevo');
  ok(await ev(()=>{montar(['lobo','aldeano','aldeano','aldeano','aldeano'],1);[1,2,3].forEach(i=>{game.sheetTarget=i;act('noche');});if(game.winner)return false;showFinModal();declararEmpate();return game.winner.k==='lobos';}),'el narrador puede declarar el empate técnico');
  // Reparto
  await ev(()=>{cfg.narratorEnabled=true;cfg.narrator='random';cfg.optional={};startGame();game.reveal.idx=game.revealList.length-1;renderReveal();});
  await pg.locator('#flipStage .flip').first().click();
  ok(await pg.isVisible('#rvStart'),'tocar la última carta también permite comenzar');
  await pg.waitForTimeout(650);await pg.click('#rvNext');await pg.waitForTimeout(550);
  ok(await ev(()=>!document.querySelector('#flipStage .flip')&&/narrador/.test(document.getElementById('rvTurn').textContent)),'al terminar no se vuelve a enseñar la primera carta');
  ok(await ev(()=>{const i=document.querySelector('#namesBox input');i.value='Ana';i.oninput({target:i});return document.getElementById('narratorSel').options[1].text.startsWith('Ana');}),'la lista de narradores sigue a los nombres');
  await pg.close();

  // Diseño en varios tamaños
  await Promise.all([[320,568],[390,844],[844,390],[768,1024],[1280,800]].map(async([w,h])=>{
    const q=await nueva(w,h),mal=[];
    const mira=async n=>{
      await q.waitForTimeout(700);
      const r=await q.evaluate(()=>{const vw=document.documentElement.clientWidth;return{
        x:[...document.querySelectorAll('body *')].filter(e=>{const c=e.getBoundingClientRect();return c.width&&!e.closest('.flip')&&(c.right>vw+1||c.left<-1);}).length,
        s:[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.closest('.flip')&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent)};});
      if(r.x)mal.push(n+': '+r.x+' fuera');if(r.s.length)mal.push(n+': pequeños '+r.s);
      if(dir)await q.screenshot({path:path.join(dir,n+'-'+w+'.png')});
    };
    await mira('config');
    await q.evaluate(()=>{cfg.names=['Maximiliano Fernández','Ana','Bartolomé de las Casas'];montar(['vidente','lobo','cupido','bruja','cazador','aldeano','aldeano','loboAlfa'],2);game.assigned[0].insignia=true;show('scr-reveal');renderReveal();});
    await mira('reparto');
    const y=await q.evaluate(()=>document.getElementById('rvNext').getBoundingClientRect().bottom);if(h>=568&&y>h)mal.push('botón del reparto fuera de pantalla');
    await q.evaluate(()=>revealNext());await mira('reparto2');
    await q.evaluate(()=>{show('scr-guided');paso('Bruja');game.acts.manada=5;renderStep();Object.assign(game.assigned[0],{amor:true,modelo:true,inmune:true,preso:true});refreshGameUI();});await mira('guiado');
    await q.evaluate(()=>{openSheet(0);});await mira('ficha');
    await q.evaluate(()=>{closeSheet();showVoteModal();});await mira('voto');
    await q.evaluate(()=>{closeVoteModal();openRules();toast('Aviso de prueba');});await mira('reglas');
    await q.evaluate(()=>{closeRules();cfg.mode=1;show('scr-game');renderGameInfo();});await mira('partida');
    await q.evaluate(()=>{openResults('scr-game');});await mira('quien');
    await q.evaluate(()=>{show('scr-game');game.assigned.forEach(p=>{if(Engine.isWolf(p))p.vivo=false;});afterAct();showFinModal();});await mira('fin');
    ok(!mal.length,`diseño ${w}×${h}`+(mal.length?': '+mal.join(' | '):''));await q.close();
  }));
  console.log(errs.length?errs.join('\n'):'sin errores de JS');if(errs.length)process.exitCode=1;
  await b.close();
})();
