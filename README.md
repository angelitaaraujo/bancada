# Bancada

Simulador de redes de computadores para as aulas de Redes (Técnico em Informática e Ciência da Computação, IFC Campus Videira).
Monte a rede arrastando dispositivos, configure placas e cabos, envie dados e veja os pacotes andando: atraso, perda, vazão, filas e camadas.

Funciona no navegador, sem instalar nada e sem cadastro. Também abre direto do arquivo `index.html`, sem internet.

**Endereço para os alunos** (depois de ativar o GitHub Pages): <https://angelitaaraujo.github.io/bancada/>

## Como começar

1. Clique em **Exemplos** e escolha uma rede pronta, ou arraste dispositivos para montar a sua.
2. Clique em um dispositivo para configurar.
3. Crie um **envio** e abra a vista **Tempo** para ver os pacotes, um passo de cada vez.
4. Clique em **Salvar** para guardar o arquivo `.bancada`.
5. Para uma atividade avaliada, clique em **Entregar**, informe nome e matrícula e envie o arquivo pelo Moodle.

O projeto e as preferências ficam no seu computador. Nada é enviado para um servidor. Em computador compartilhado, salve o arquivo antes de sair.

## Acessibilidade

Uso completo pelo teclado, Libras (VLibras, com internet), modo simples, paletas para daltonismo, alto contraste, tamanho do texto, movimento reduzido e a rede em forma de tabela.

## Para quem mantém

- Como publicar e conferir: [docs/PUBLICAR.md](docs/PUBLICAR.md)
- Plano: [docs/PLANO.md](docs/PLANO.md) · Especificação: [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md)
- Testes: `node testes/motor.test.js` e `node testes/contraste.test.js`
