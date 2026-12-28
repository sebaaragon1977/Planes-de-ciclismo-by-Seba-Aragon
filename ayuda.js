/* RutaViva — chatbot de ayuda.
   Botón flotante "💬" que abre un chat: responde dudas frecuentes al instante (base de respuestas en español,
   inglés y portugués) y, si no sabe la respuesta, guarda la pregunta para que Seba la conteste
   (tabla feedback, app = "rutaviva-chat"). Botón "🐞 Reportar una falla": guarda el reporte con el contexto
   (ruta, km, bici, rodillo, navegador) en feedback con app = "rutaviva-falla"; un trigger de la base lo manda por
   mail a Seba (supabase/mensajes/aviso_fallas.sql). */
(() => {
  const lang = () => { const l = document.documentElement.lang || (navigator.language || "es").slice(0, 2); return ["es", "en", "pt"].includes(l) ? l : "es"; };

  // ---------- Base de respuestas ----------
  // k = palabras clave (sin tildes, minúsculas); a = respuesta por idioma
  const KB = [
    { k: ["que es", "rutaviva", "para que sirve", "como funciona", "what is", "how does it work", "o que e"],
      a: { es: "RutaViva es un simulador de ciclismo indoor gratis que funciona en el navegador. Cargás cualquier ruta (un GPX de tu Garmin o una de las 34 rutas famosas que vienen incluidas), la ves en 3D y tu rodillo smart se endurece o se afloja según la pendiente real, con clima y hora en vivo del lugar.",
           en: "RutaViva is a free indoor cycling simulator that runs in your browser. Load any route (a GPX from your Garmin or one of the 34 famous built-in climbs), ride it in 3D and your smart trainer gets harder or easier with the real gradient, with live weather and local time.",
           pt: "O RutaViva é um simulador de ciclismo indoor grátis que roda no navegador. Carregue qualquer rota (um GPX do seu Garmin ou uma das 34 rotas famosas incluídas), pedale em 3D e o seu rolo smart fica mais pesado ou leve conforme a inclinação real, com clima e hora ao vivo." } },
    { k: ["gratis", "precio", "cuesta", "pagar", "suscripcion", "tarjeta", "free", "price", "cost", "pay", "subscription", "gratuito", "preco"],
      a: { es: "Es 100% gratis: sin suscripción y sin tarjeta. Solo necesitás registrarte con tu mail.",
           en: "It's 100% free: no subscription and no credit card. You just sign up with your email.",
           pt: "É 100% grátis: sem assinatura e sem cartão. Só precisa se cadastrar com seu e-mail." } },
    { k: ["rodillo", "compatible", "bkool", "wahoo", "tacx", "elite", "kickr", "saris", "ftms", "trainer", "smart", "rolo", "marca"],
      a: { es: "Funciona con rodillos smart que transmiten por Bluetooth el estándar FTMS (Fitness Machine) o potencia (Cycling Power): la mayoría de Bkool, Wahoo, Tacx, Elite, Saris, JetBlack, Van Rysel y otros modernos. También podés conectar por ANT+ con un pendrive USB. Para que el rodillo cambie la resistencia tiene que ser smart (FTMS o ANT+ FE-C); con un medidor de potencia solo, ves los datos pero la resistencia no cambia.",
           en: "It works with smart trainers that broadcast Bluetooth FTMS (Fitness Machine) or Cycling Power: most Bkool, Wahoo, Tacx, Elite, Saris, JetBlack, Van Rysel and other modern trainers. You can also connect via ANT+ with a USB stick. To change resistance it must be a smart trainer (FTMS or ANT+ FE-C); with only a power meter you'll see your data but resistance won't change.",
           pt: "Funciona com rolos smart que transmitem Bluetooth FTMS (Fitness Machine) ou potência (Cycling Power): a maioria dos Bkool, Wahoo, Tacx, Elite, Saris, JetBlack, Van Rysel e outros modernos. Também dá para conectar por ANT+ com um pendrive USB. Para mudar a resistência o rolo precisa ser smart (FTMS ou ANT+ FE-C)." } },
    { k: ["no me conecta", "no conecta el rodillo", "no se conecta", "won t connect", "wont connect", "doesn t connect", "nao conecta", "conectar", "conecta", "no conecta", "no encuentra", "bluetooth", "emparejar", "connect", "pair", "not found", "conectar rolo"],
      a: { es: "Tocá \"❓ Cómo conectar el rodillo\" en Sensores: te guía paso a paso y te dice si quedó bien. Elegís Bluetooth o pendrive ANT+, marcás tu rodillo en la ventanita del navegador y aceptás. Si no aparece: 1) usá Chrome o Edge en compu (Safari y el iPhone no tienen Bluetooth web); 2) cerrá otras apps que lo estén usando (Zwift, Bkool, la app de la marca) porque el rodillo acepta una sola conexión; 3) pedaleá un poco para despertarlo; 4) en Windows/Mac fijate que el Bluetooth esté prendido. Si tenés un pendrive ANT+, usá el botón ANT+.",
           en: "Tap \"❓ How to connect your trainer\" under Sensors: it guides you step by step and tells you if it worked. Choose Bluetooth or ANT+ stick, pick your trainer in the browser pop-up and accept. If it doesn't show up: 1) use Chrome or Edge on a computer (Safari and iPhone don't support web Bluetooth); 2) close other apps using it (Zwift, the brand's app) because the trainer accepts only one connection; 3) pedal a little to wake it up; 4) check Bluetooth is on. If you have an ANT+ USB stick, use the ANT+ button.",
           pt: "Toque em \"❓ Como conectar o rolo\" em Sensores: ele guia passo a passo e diz se deu certo. Escolha Bluetooth ou pendrive ANT+, marque seu rolo na janela do navegador e aceite. Se não aparecer: 1) use Chrome ou Edge no computador (Safari e iPhone não têm Bluetooth web); 2) feche outros apps que estejam usando o rolo; 3) pedale um pouco para acordá-lo; 4) confira se o Bluetooth está ligado." } },
    { k: ["navegador", "chrome", "edge", "safari", "firefox", "browser", "navegador"],
      a: { es: "Usá Google Chrome o Microsoft Edge en la compu (Windows, Mac, Linux o Chromebook) o en una tablet Android. Safari y Firefox no permiten conectar el rodillo por Bluetooth desde la web.",
           en: "Use Google Chrome or Microsoft Edge on a computer (Windows, Mac, Linux or Chromebook) or an Android tablet. Safari and Firefox don't allow connecting a trainer over Bluetooth from the web.",
           pt: "Use Google Chrome ou Microsoft Edge no computador (Windows, Mac, Linux ou Chromebook) ou num tablet Android. Safari e Firefox não permitem conectar o rolo por Bluetooth pela web." } },
    { k: ["celular", "movil", "telefono", "iphone", "android", "ipad", "tablet", "phone", "mobile", "celular"],
      a: { es: "Para pedalear conviene la compu (PC o Mac) o una tablet Android con Chrome: la pantalla grande y el Bluetooth web hacen la diferencia. En el celular podés mirar rutas y la agenda, pero el iPhone/iPad no permite conectar el rodillo desde el navegador. Entrá desde la compu con el mismo usuario.",
           en: "For riding, use a computer (PC or Mac) or an Android tablet with Chrome: the big screen and web Bluetooth make the difference. On a phone you can browse routes and the calendar, but iPhone/iPad can't connect a trainer from the browser. Open it on your computer with the same account.",
           pt: "Para pedalar, use o computador (PC ou Mac) ou um tablet Android com Chrome. No celular dá para ver rotas e a agenda, mas iPhone/iPad não conectam o rolo pelo navegador. Entre pelo computador com a mesma conta." } },
    { k: ["gpx", "garmin", "strava", "cargar ruta", "subir ruta", "mi ruta", "importar", "upload", "my route", "import", "komoot", "ride with gps"],
      a: { es: "Tocá \"📂 Cargar GPX\" (o arrastrá el archivo a la ventana). El GPX lo bajás de Garmin Connect (Actividad o Recorrido → ⚙️ → Exportar GPX), de Strava (Actividad → ⋯ → Exportar GPX), Komoot o Ride with GPS. Si el archivo no trae altura, la app la completa sola.",
           en: "Tap \"📂 Load GPX\" (or drag the file onto the window). Export the GPX from Garmin Connect (Activity or Course → ⚙️ → Export GPX), Strava (Activity → ⋯ → Export GPX), Komoot or Ride with GPS. If the file has no elevation, the app fills it in.",
           pt: "Toque em \"📂 Carregar GPX\" (ou arraste o arquivo para a janela). Exporte o GPX do Garmin Connect, Strava, Komoot ou Ride with GPS. Se o arquivo não tiver altitude, o app completa." } },
    { k: ["rutas", "puertos", "alpe", "stelvio", "tourmalet", "angliru", "ventoux", "incluidas", "famosas", "routes", "climbs", "rotas"],
      a: { es: "Vienen 34 rutas listas: Alpe d'Huez, Stelvio, Tourmalet, Galibier, Mont Ventoux, Angliru, Covadonga, Mortirolo, Zoncolan, Teide, Sa Calobra, Mur de Huy y más, y en Argentina 7 Lagos, Cuesta del Obispo, Villavicencio, Carlos Paz y otras. Las elegís en el menú de rutas.",
           en: "34 routes are ready to ride: Alpe d'Huez, Stelvio, Tourmalet, Galibier, Mont Ventoux, Angliru, Covadonga, Mortirolo, Zoncolan, Teide, Sa Calobra, Mur de Huy and more, plus Argentine classics. Pick them in the routes menu.",
           pt: "Vêm 34 rotas prontas: Alpe d'Huez, Stelvio, Tourmalet, Galibier, Mont Ventoux, Angliru, Zoncolan, Teide e mais. Escolha no menu de rotas." } },
    { k: ["no simula", "no simula la pendiente", "no cambia la resistencia", "no se endurece", "solo potencia", "doesn t simulate", "resistance doesn t change", "not simulating", "power only", "nao simula", "nao muda a resistencia", "so potencia"],
      a: { es: "Si ves los vatios pero el rodillo no se endurece en las subidas, quedó conectado en \"solo potencia\". Por Bluetooth, la pendiente funciona con rodillos que tienen FTMS (la mayoría de los modernos). Otros, como el Bkool Smart Pro 2, por Bluetooth solo mandan potencia y necesitan un pendrive USB ANT+. También puede ser que otra app o tu reloj tenga el control: cerralos y reconectá. Tocá \"❓ Cómo conectar el rodillo\" en Sensores: ahí ves si el rodillo quedó con control de pendiente.",
           en: "If you see your watts but the trainer doesn't get harder on climbs, it's connected as \"power only\". Over Bluetooth, gradient works with trainers that have FTMS (most modern ones). Others, such as the Bkool Smart Pro 2, only send power over Bluetooth and need an ANT+ USB stick. Another app or your watch may also be holding control: close them and reconnect. Tap \"❓ How to connect your trainer\" under Sensors to see whether gradient control is on.",
           pt: "Se você vê os watts mas o rolo não fica pesado nas subidas, ele está conectado em \"só potência\". Por Bluetooth, a inclinação funciona com rolos que têm FTMS (a maioria dos modernos). Outros, como o Bkool Smart Pro 2, só enviam potência por Bluetooth e precisam de um pendrive USB ANT+. Outro app ou seu relógio também pode estar com o controle: feche-os e reconecte. Toque em \"❓ Como conectar o rolo\" em Sensores para ver se o controle de inclinação está ativo." } },
    { k: ["resistencia", "pendiente", "dificultad", "dureza", "muy duro", "muy facil", "resistance", "gradient", "too hard", "too easy", "difficulty", "resistencia rolo"],
      a: { es: "La resistencia sigue la pendiente real de la ruta, más el viento en vivo si el clima está prendido, y se aliviana cuando vas a rueda de otro ciclista. Si se siente demasiado duro o blando, probá la calibración (spin-down) en \"⚙️ Calibración avanzada\" y revisá que tu peso esté bien cargado.",
           en: "Resistance follows the route's real gradient, plus live wind if weather is on, and eases when you draft behind another rider. If it feels too hard or too easy, run the spin-down in \"⚙️ Advanced calibration\" and check your weight is set correctly.",
           pt: "A resistência segue a inclinação real da rota, mais o vento ao vivo se o clima estiver ligado. Se parecer pesado ou leve demais, faça a calibração (spin-down) e confira seu peso." } },
    { k: ["clima", "viento", "lluvia", "nieve", "hora", "weather", "wind", "rain", "snow", "tempo"],
      a: { es: "Con \"Condiciones climáticas y hora en vivo\" prendido, la app trae el clima real del lugar de la ruta: el viento de frente te frena y el de cola te empuja, y ves lluvia, nieve y la luz de la hora local. Lo apagás con el mismo interruptor.",
           en: "With \"Live weather and local time\" on, the app pulls real weather at the route: headwind slows you, tailwind pushes you, and you'll see rain, snow and the local daylight. Turn it off with the same switch.",
           pt: "Com \"Clima e hora ao vivo\" ligado, o app usa o clima real do local da rota: vento contra freia, a favor empurra, e você vê chuva, neve e a luz da hora local." } },
    { k: ["entrenamiento", "zwo", "workout", "erg", "intervalos", "plan", "treino", "series"],
      a: { es: "Podés cargar un entrenamiento estructurado en \"🏋️ Cargar entrenamiento\" (archivo .zwo de Zwift o .json). Mientras pedaleás podés subir o bajar la intensidad un 5% o saltar un bloque.",
           en: "Load a structured workout with \"🏋️ Load workout\" (Zwift .zwo or .json). While riding you can raise or lower intensity by 5% or skip a block.",
           pt: "Carregue um treino estruturado em \"🏋️ Carregar treino\" (.zwo do Zwift ou .json). Durante o treino dá para subir ou baixar 5% ou pular um bloco." } },
    { k: ["pulso", "pulsometro", "frecuencia", "banda", "heart", "hr", "monitor", "cardiaco", "frequencia"],
      a: { es: "Conectá tu banda de pulso Bluetooth con \"❤️ Conectar pulsómetro\". Si tu reloj Garmin transmite el pulso (modo \"Transmitir frecuencia cardíaca\"), también aparece.",
           en: "Connect your Bluetooth heart-rate strap with \"❤️ Connect HR monitor\". If your Garmin watch broadcasts heart rate (\"Broadcast heart rate\" mode), it shows up too.",
           pt: "Conecte sua cinta cardíaca Bluetooth em \"❤️ Conectar monitor\". Relógios Garmin em modo \"Transmitir FC\" também aparecem." } },
    { k: ["amigos", "grupo", "encuentro", "agenda", "juntos", "videollamada", "friends", "group ride", "meetup", "together", "video", "amigos"],
      a: { es: "En la agenda de encuentros podés proponer una salida (día y hora, se muestra en tu hora local y en UTC) y otros se suman. Durante la salida se ven en la misma ruta y, si querés, con videollamada (la activás o apagás con su botón).",
           en: "In the meetups calendar you can propose a group ride (day and time, shown in your local time and UTC) and others can join. During the ride you see each other on the same route, with optional video call (toggle it with its switch).",
           pt: "Na agenda de encontros você propõe um pedal (dia e hora, mostrado no seu horário e em UTC) e outros entram. Durante o pedal vocês se veem na mesma rota, com videochamada opcional." } },
    { k: ["ropa", "maillot", "kit", "colores", "equipo", "equipacion", "avatar", "jersey", "team kit", "camisa"],
      a: { es: "Podés elegir la equipación de tu ciclista en el selector de ropa: colores clásicos y 9 inspiradas en equipos del pelotón europeo. La bici de ruta y el ciclista 3D se activan con sus interruptores.",
           en: "Pick your rider's kit in the clothing selector: classic colors plus 9 inspired by European pro teams. The road bike and 3D rider have their own switches.",
           pt: "Escolha o uniforme do seu ciclista no seletor de roupa: cores clássicas e 9 inspiradas em equipes europeias." } },
    { k: ["lento", "lag", "trabado", "fps", "rendimiento", "pesado", "slow", "laggy", "performance", "travando"],
      a: { es: "Si va lento, apagá los interruptores más pesados: \"Público 3D realista\", \"Árboles realistas\" y \"Relieve e imagen satelital reales\". Cerrá otras pestañas y, si es notebook, enchufala a corriente.",
           en: "If it's slow, turn off the heavier switches: \"Realistic 3D crowd\", \"Realistic trees\" and satellite map. Close other tabs and plug your laptop in.",
           pt: "Se estiver lento, desligue \"Público 3D realista\", \"Árvores realistas\" e o mapa de satélite, e feche outras abas." } },
    { k: ["contrasena", "password", "login", "registro", "cuenta", "mail", "confirmar", "no llega", "account", "sign up", "email", "senha", "conta"],
      a: { es: "Te registrás con tu mail y te llega un correo para confirmar (si no aparece, mirá en spam o promociones). Si olvidaste la contraseña, tocá \"¿Olvidaste tu clave?\" en la pantalla de ingreso.",
           en: "Sign up with your email and confirm via the email we send (check spam/promotions if you can't find it). If you forgot your password, use \"Forgot your password?\" on the sign-in screen.",
           pt: "Cadastre-se com seu e-mail e confirme pelo link enviado (veja no spam). Se esqueceu a senha, use \"Esqueceu a senha?\" na tela de entrada." } },
    { k: ["datos", "privacidad", "borrar", "eliminar cuenta", "privacy", "delete", "data", "dados", "excluir"],
      a: { es: `RutaViva guarda solo tu mail, país, ciudad, idioma y datos de uso para estadísticas; no se venden ni se comparten. Para borrar tu cuenta, dejá el pedido acá en el chat (con la sesión iniciada) y se borra.`,
           en: `RutaViva stores only your email, country, city, language and usage data for statistics; nothing is sold or shared. To delete your account, leave the request here in the chat (while signed in) and it will be deleted.`,
           pt: `O RutaViva guarda só seu e-mail, país, cidade, idioma e dados de uso para estatísticas; nada é vendido. Para excluir a conta, deixe o pedido aqui no chat (com a sessão iniciada).` } },
    { k: ["sin rodillo", "sin smart", "rodillo normal", "no tengo rodillo", "without trainer", "dumb trainer", "no trainer", "sem rolo"],
      a: { es: "Podés probar la app sin rodillo con el botón \"Demo\". Con un rodillo común (no smart) y un medidor de potencia Bluetooth ves tus datos, pero la resistencia no cambia sola.",
           en: "You can try the app without a trainer using the \"Demo\" button. With a basic (non-smart) trainer and a Bluetooth power meter you'll see your data, but resistance won't change.",
           pt: "Dá para testar sem rolo com o botão \"Demo\". Com rolo comum e medidor de potência Bluetooth você vê seus dados, mas a resistência não muda." } },
    { k: ["contacto", "quien", "creador", "hablar", "soporte", "contact", "who made", "support", "contato"],
      a: { es: `RutaViva la creó Seba Aragón, ciclista argentino. Dejá tu pregunta o sugerencia acá en el chat (con la sesión iniciada) y te responde por mail, o escribile a @rutaviva3d_smartroller_app en Instagram.`,
           en: `RutaViva was created by Seba Aragón, an Argentine cyclist. Leave your question or suggestion here in the chat (while signed in) and he'll reply by email, or message @rutaviva3d_smartroller_app on Instagram.`,
           pt: `O RutaViva foi criado por Seba Aragón, ciclista argentino. Deixe sua pergunta aqui no chat (com a sessão iniciada) e ele responde por e-mail, ou escreva para @rutaviva3d_smartroller_app no Instagram.` } },
  ];
  const TX = {
    es: { btn: "¿Dudas?", title: "Ayuda de RutaViva", hi: "¡Hola! 👋 Soy el asistente de RutaViva. Preguntame lo que quieras sobre la app: rodillos compatibles, cómo cargar una ruta, el clima, entrenamientos…", ph: "Escribí tu pregunta…", send: "Enviar",
          miss: "No tengo esa respuesta todavía 🤔. Le pasé tu pregunta a Seba, el creador, y te va a contestar por mail. Mientras tanto, ¿te ayudo con algo más?", missAnon: `No tengo esa respuesta todavía 🤔. Iniciá sesión y volvé a preguntarme (le paso tu pregunta a Seba y te contesta por mail), o escribile a @rutaviva3d_smartroller_app en Instagram.`,
          rep: "🐞 Reportar una falla", repAsk: "Contame qué falló: en qué ruta, qué hiciste y qué pasó (si podés, qué rodillo y navegador usás). Lo que escribas abajo me llega directo y lo reviso esta semana.", repOk: "¡Gracias! 🙌 Tu reporte ya me llegó. Lo reviso y te respondo por mail.", repAnon: "Para mandarme el reporte iniciá sesión (así te puedo responder). También podés escribirme por Instagram a @rutaviva3d_smartroller_app.",
          chips: ["¿Es gratis?", "¿Mi rodillo es compatible?", "No me conecta el rodillo", "¿Cómo cargo mi GPX?", "¿Funciona en el celular?"] },
    en: { btn: "Questions?", title: "RutaViva help", hi: "Hi! 👋 I'm the RutaViva assistant. Ask me anything about the app: compatible trainers, loading a route, weather, workouts…", ph: "Type your question…", send: "Send",
          miss: "I don't have that answer yet 🤔. I've passed your question to Seba, the creator, and he'll reply by email. Anything else I can help with?", missAnon: `I don't have that answer yet 🤔. Sign in and ask me again (I'll pass your question to Seba and he'll reply by email), or message @rutaviva3d_smartroller_app on Instagram.`,
          rep: "🐞 Report a bug", repAsk: "Tell me what went wrong: which route, what you did and what happened (and if you can, your trainer and browser). What you type below reaches me directly and I'll check it this week.", repOk: "Thanks! 🙌 Your report reached me. I'll look into it and reply by email.", repAnon: "To send the report please sign in (so I can reply). You can also message me on Instagram at @rutaviva3d_smartroller_app.",
          chips: ["Is it free?", "Is my trainer compatible?", "My trainer won't connect", "How do I load my GPX?", "Does it work on a phone?"] },
    pt: { btn: "Dúvidas?", title: "Ajuda do RutaViva", hi: "Olá! 👋 Sou o assistente do RutaViva. Pergunte o que quiser sobre o app: rolos compatíveis, carregar uma rota, clima, treinos…", ph: "Escreva sua pergunta…", send: "Enviar",
          miss: "Ainda não tenho essa resposta 🤔. Passei sua pergunta para o Seba, o criador, e ele responde por e-mail. Posso ajudar com algo mais?", missAnon: `Ainda não tenho essa resposta 🤔. Entre na sua conta e pergunte de novo (eu passo a pergunta para o Seba), ou escreva para @rutaviva3d_smartroller_app no Instagram.`,
          rep: "🐞 Relatar um erro", repAsk: "Conte o que falhou: em qual rota, o que você fez e o que aconteceu (se puder, qual rolo e navegador). O que escrever abaixo chega direto para mim e vou ver nesta semana.", repOk: "Obrigado! 🙌 Seu relato chegou. Vou analisar e responder por e-mail.", repAnon: "Para enviar o relato faça login (assim posso responder). Também pode me escrever no Instagram @rutaviva3d_smartroller_app.",
          chips: ["É grátis?", "Meu rolo é compatível?", "O rolo não conecta", "Como carrego meu GPX?", "Funciona no celular?"] },
  };

  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.,;:()"]/g, " ").replace(/\s+/g, " ").trim();
  function answer(q) {
    const n = " " + norm(q) + " ";
    let best = null, bs = 0;
    for (const e of KB) {
      let s = 0;
      for (const k of e.k) if (n.includes(" " + k + " ") || (k.length > 4 && n.includes(k))) s += k.split(" ").length + (k.length > 6 ? 0.5 : 0);
      if (s > bs) { bs = s; best = e; }
    }
    return bs > 0 ? best.a[qlang(q)] || best.a.es : null;
  }
  // idioma de la pregunta (si escriben en inglés o portugués en la versión en español, responde en su idioma)
  function qlang(q) {
    const w = " " + norm(q) + " ";
    const c = (arr) => arr.reduce((n, x) => n + (w.includes(" " + x + " ") ? 1 : 0), 0);
    const en = c(["the", "my", "does", "is", "it", "how", "with", "can", "work", "what", "do", "i", "you", "won", "trainer", "free"]);
    const pt = c(["voce", "meu", "minha", "nao", "funciona no", "como faco", "rolo", "gratis", "e gratis", "obrigado", "posso"]);
    const es = c(["el", "la", "mi", "es", "como", "que", "no", "me", "con", "funciona", "puedo", "rodillo", "anda", "se"]);
    if (en > es && en >= pt) return "en"; if (pt > es && pt > en) return "pt"; if (es > 0) return "es"; return lang();
  }

  // ---------- Interfaz ----------
  const css = `#rvChatBtn{position:fixed;right:18px;bottom:18px;z-index:9990;background:#ff6a2b;color:#fff;border:0;border-radius:28px;padding:12px 18px;font:700 15px system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer}
  #rvChat{position:fixed;right:18px;bottom:76px;z-index:9991;width:min(370px,calc(100vw - 24px));height:min(540px,calc(100vh - 110px));background:#111827;color:#e8edf6;border:1px solid #2a3550;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.5);display:none;flex-direction:column;overflow:hidden;font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
  #rvChat.open{display:flex}
  #rvChat header{background:#182235;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;font-weight:700}
  #rvChat header b{color:#ff6a2b}#rvChat header button{background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer}
  #rvChatLog{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
  .rvm{max-width:85%;padding:9px 12px;border-radius:14px;white-space:pre-wrap}
  .rvm.bot{background:#1d2840;align-self:flex-start;border-bottom-left-radius:4px}
  .rvm.me{background:#ff6a2b;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
  #rvChatChips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}
  #rvChatChips button{background:#1d2840;color:#cfd8ea;border:1px solid #33415f;border-radius:16px;padding:5px 10px;font-size:13px;cursor:pointer}
  #rvChatForm{display:flex;gap:6px;padding:10px;border-top:1px solid #243049}
  #rvChatForm input{flex:1;background:#0b1220;color:#fff;border:1px solid #33415f;border-radius:12px;padding:10px;font-size:15px;outline:none}
  #rvChatForm button{background:#ff6a2b;color:#fff;border:0;border-radius:12px;padding:0 14px;font-weight:700;cursor:pointer}`;
  function build() {
    if (document.getElementById("rvChatBtn")) return;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const x = TX[lang()];
    const btn = document.createElement("button"); btn.id = "rvChatBtn"; btn.textContent = "💬 " + x.btn;
    const box = document.createElement("div"); box.id = "rvChat";
    box.innerHTML = `<header><span>💬 <b>${x.title}</b></span><button aria-label="cerrar">✕</button></header><div id="rvChatLog"></div><div id="rvChatChips"></div>
      <form id="rvChatForm"><input id="rvChatIn" autocomplete="off" maxlength="500" placeholder="${x.ph}"><button>${x.send}</button></form>`;
    document.body.append(btn, box);
    const log = box.querySelector("#rvChatLog"), chips = box.querySelector("#rvChatChips"), inp = box.querySelector("#rvChatIn");
    const say = (t, who) => { const m = document.createElement("div"); m.className = "rvm " + who; m.textContent = t; log.appendChild(m); log.scrollTop = log.scrollHeight; };
    let started = false, reporting = false;
    const ctx = () => { const S = window.__S || {}, r = S.route; return ` [ruta: ${r ? r.name : "-"} · km ${S.d ? (S.d / 1000).toFixed(1) : "-"} · bici ${S.bikeType || "-"} · rodillo ${S.trainer ? `${S.trainer.name || (S.trainer.dev && (S.trainer.dev.name || S.trainer.dev.productName)) || "?"} (${S.trainer.kind}/${S.trainer.mode || "-"}/control ${S.trainer.kind === "ant" ? "sí" : S.trainer.controlOk ? "sí" : "no"})` : "no"} · ${navigator.userAgent.slice(0, 120)} · ${innerWidth}x${innerHeight}]`; };
    const open = () => {
      box.classList.add("open");
      if (!started) { started = true; say(x.hi, "bot");
        const rb = document.createElement("button"); rb.type = "button"; rb.textContent = x.rep; rb.style.borderColor = "#ff6a2b";
        rb.onclick = () => { reporting = true; say(x.rep, "me"); say(x.repAsk, "bot"); inp.focus(); }; chips.appendChild(rb);
        for (const c of x.chips) { const b = document.createElement("button"); b.type = "button"; b.textContent = c; b.onclick = () => ask(c); chips.appendChild(b); } }
      setTimeout(() => inp.focus(), 50);
    };
    async function ask(q) {
      q = q.trim(); if (!q) return;
      say(q, "me"); inp.value = "";
      if (reporting) {
        reporting = false;
        const rv = window.__RV, sb = rv && rv.sb, user = rv && rv.user;
        if (sb && user) {
          try { await sb.from("feedback").insert({ app: "rutaviva-falla", comentario: (q + ctx()).slice(0, 1500) }); say(x.repOk, "bot"); }
          catch (e) { console.warn("[ayuda]", e); say(x.repAnon, "bot"); }
        } else say(x.repAnon, "bot");
        return;
      }
      const a = answer(q);
      await new Promise((r) => setTimeout(r, 350));
      if (a) { say(a, "bot"); return; }
      const rv = window.__RV, sb = rv && rv.sb, user = rv && rv.user;
      if (sb && user) {
        try { await sb.from("feedback").insert({ app: "rutaviva-chat", comentario: q.slice(0, 500) }); } catch (e) { console.warn("[ayuda]", e); }
        say(x.miss, "bot");
      } else say(x.missAnon, "bot");
    }
    window.rvAyudaFalla = () => { open(); reporting = true; say(x.repAsk, "bot"); inp.focus(); };
    btn.onclick = () => (box.classList.contains("open") ? box.classList.remove("open") : open());
    box.querySelector("header button").onclick = () => box.classList.remove("open");
    box.querySelector("#rvChatForm").onsubmit = (e) => { e.preventDefault(); ask(inp.value); };
    // el aviso de celular y los modales quedan por encima; el botón se esconde mientras pedaleás en pantalla completa
    document.addEventListener("fullscreenchange", () => { btn.style.display = document.fullscreenElement ? "none" : ""; });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", build); else build();
  window.__AYUDA = { answer };
})();
