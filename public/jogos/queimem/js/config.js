// ===== Configuração central do jogo (metadados AVIN, tema, armazenamento) =====
var AVIN = {
  id: 'queimem-as-bruxas-solo',
  name: 'Queimem as Bruxas! — Solo',
  version: '1.0.0',
  description: 'Um vilarejo, uma bruxa e quatro lacaios escondidos. Faça as perguntas certas, descubra quem serve à bruxa e acenda a fogueira — sem queimar inocentes.',
  players: '1 jogador contra o computador (Padre ou Bruxa)',
  duration: '5–10 min',
  category: 'Dedução · Terror · Print and Play digital',
  status: 'Primeira versão jogável',
  credits: {
    game: 'Homenagem de fã, gratuita e sem fins lucrativos, ao jogo “Queimem as Bruxas!”, de Tiago Junges (Coisinha Verde). Sem vínculo oficial nem aprovação do autor',
    tiles: 'Tiles e cenas: arte gerada por IA, fornecida pelo responsável pela adaptação',
    original: 'Modo Original: ilustrações da folha Print and Play',
    audio: 'Música: gerada com Suno (plano gratuito, uso não comercial). Efeitos: sintetizados no navegador (Web Audio)'
  },
  links: { rules: 'https://coisinhaverde.com.br/jogos/portfolio/mini-jogos/#queimem', avin: 'https://trodrigues1505.github.io/avin-site/' },
  cover: 'assets/cover.jpg',
  storagePrefix: 'avin.queimem-as-bruxas.',
  saveVersion: 1
};

// Tema do modo Aprimorado. Troque aqui para mudar a aparência sem tocar no motor.
var THEME = {
  '--gold': '#d9a441', '--gold-d': '#8a6420', '--ember': '#ff7a1a', '--blood': '#9b1d14',
  '--parch': '#ecd8a8', '--parch2': '#cfae72', '--parch-ink': '#2b1a0d', '--cream': '#f3e6c4',
  '--wood': '#24160e', '--wood2': '#3a2415',
  '--font-title': "'Cinzel', 'Trajan Pro', Georgia, serif",
  '--font-body': "'Crimson Pro', Georgia, 'Times New Roman', serif"
};
(function () { for (var k in THEME) document.documentElement.style.setProperty(k, THEME[k]); })();
