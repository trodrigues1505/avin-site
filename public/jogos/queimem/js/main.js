// Inicialização
UI.init();
if (!Intro.seen() && !/[?&]nointro/.test(location.search)) Intro.play();
