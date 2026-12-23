// Xadrez — o computador pensa aqui, num Web Worker, para a página não travar.
// Recebe { id, fen, lances, tempo } e devolve { id, ...resultado de XadrezIA.pensar }.
importScripts("motor.js", "ia.js");
self.onmessage = (ev) => {
  const { id, fen, lances, tempo } = ev.data;
  const r = self.XadrezIA.pensar(fen, lances, tempo);
  self.postMessage({ id, ...r });
};
