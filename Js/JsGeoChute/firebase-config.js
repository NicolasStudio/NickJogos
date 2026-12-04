// =============================================================
//  Configuração do Firebase (usado só no modo Multijogador)
// =============================================================
//  1. Acesse https://console.firebase.google.com e crie um projeto.
//  2. No menu "Criação" > "Realtime Database", clique em "Criar banco de dados"
//     (pode escolher a região "us-central1") e comece no "modo bloqueado".
//  3. Na aba "Regras" do Realtime Database, cole o conteúdo do arquivo
//     database.rules.json (desta pasta) e clique em "Publicar".
//  4. Em "Configurações do projeto" (engrenagem) > "Seus apps", clique no ícone </>
//     para registrar um app da Web e copie o objeto firebaseConfig.
//  5. Cole os valores abaixo, no lugar de "COLE_AQUI".
//
//  Esses dados não são senha: eles ficam visíveis no navegador de qualquer jogador.
//  Quem protege o banco são as regras do passo 3.
// =============================================================
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyA0Q5dTitLuna467JnJZziVaVyksnLFv_g",
  authDomain: "geochute-a453c.firebaseapp.com",
  databaseURL: "https://geochute-a453c-default-rtdb.firebaseio.com",
  projectId: "geochute-a453c",
  storageBucket: "geochute-a453c.firebasestorage.app",
  messagingSenderId: "511374431366",
  appId: "1:511374431366:web:34fa51f3fdda261d8c6d07",
};
