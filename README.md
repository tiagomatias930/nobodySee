# 🔒 Nobody See — Esteganografia Segura e Criptografada

O **Nobody See** é uma aplicação web moderna e extremamente segura que permite ocultar mensagens, links ou **qualquer tipo de ficheiro de até 15MB** dentro de imagens PNG comuns. Todo o processamento ocorre inteiramente no lado do cliente (client-side), garantindo privacidade total aos seus dados.

---

## ✨ Características Principais

* **📁 Esconder Qualquer Ficheiro (< 15MB)**: Suporte para ocultar qualquer tipo de ficheiro (documentos, imagens, vídeos, áudios, PDFs, arquivos compactados, etc.).
* **🔒 Proteção por Código de Acesso**: Criptografia simétrica opcional usando as APIs criptográficas nativas do navegador. Somente quem possui a senha correta consegue extrair ou ler os dados.
* **🎥 Pré-visualização Automática de Mídia**: Reprodutores inline integrados na interface para pré-visualizar imagens, áudios e vídeos diretamente na tela assim que descriptografados.
* **⚡ Download Automático de Ficheiros**: Ao decodificar uma imagem com um ficheiro secreto, o download do mesmo é iniciado de forma automática no formato e nome originais.
* **🎨 Design UX/UX Premium**: Interface de utilizador ultra-moderna escura (*pitch black*), com efeitos de brilho em degradê laranja/coral e badges de produto inspirados em interfaces SaaS de ponta.
* **🛡️ 100% Client-Side**: Nenhuma imagem ou ficheiro é enviado para qualquer servidor. Seus dados nunca saem da sua máquina.

---

## 🛠️ Detalhes Técnicos

### 1. Esteganografia de Chunk PNG (`prSt`)
A aplicação utiliza a biblioteca [`lib/png-utils.ts`](./lib/png-utils.ts) para ler e escrever diretamente na estrutura binária da imagem PNG.
* O payload é injetado como um chunk privado auxiliar personalizado chamado `prSt` (Private Steganography).
* Isso garante que a imagem continue sendo renderizada normalmente por qualquer visualizador de imagens padrão sem corromper o arquivo visual, mantendo a mensagem imperceptível aos olhos comuns.

### 2. Algoritmo de Criptografia
Para a proteção por código de acesso na classe [`lib/crypto-utils.ts`](./lib/crypto-utils.ts), a aplicação faz uso da **Web Crypto API**:
* **Derivação de Chave (KDF)**: Usa **PBKDF2** com algoritmo hash **SHA-256**, aplicando um sal (*salt*) aleatório exclusivo de 16 bytes e 100.500 iterações para gerar uma chave simétrica de 256 bits a partir da senha inserida.
* **Criptografia Simétrica**: Usa o algoritmo **AES-GCM** (AES de 256 bits em modo Galois/Counter) com um vetor de inicialização (*IV*) exclusivo de 12 bytes por payload.
* O payload final criptografado é serializado como uma string base64 estruturada contendo o sal, o IV, e os dados criptografados.

---

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos
Certifique-se de ter o **Node.js** (versão 18 ou superior) e o **npm** instalados.

### 1. Instalar as Dependências
No diretório raiz do projeto, instale os pacotes npm necessários:
```bash
npm install
```

### 2. Iniciar o Servidor de Desenvolvimento
Inicie o ambiente de desenvolvimento local:
```bash
npm run dev
```
A aplicação estará disponível em `http://localhost:3000`.

### 3. Gerar a Versão de Produção
Para verificar a integridade dos tipos do TypeScript e compilar a aplicação otimizada para produção:
```bash
npm run build
```

---

## 💻 Tecnologias Utilizadas

* **Framework**: [Next.js](https://nextjs.org/) (React 19)
* **Estilização**: [Tailwind CSS](https://tailwindcss.com/)
* **Ícones**: [Lucide React](https://lucide.dev/)
* **Criptografia**: Web Crypto API nativa do navegador
* **Linguagem**: TypeScript
