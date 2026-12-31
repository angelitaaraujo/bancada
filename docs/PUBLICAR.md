# Publicar a Bancada no GitHub Pages

O aplicativo já está pronto para publicar: não há nada para compilar, os caminhos são relativos e o arquivo `.nojekyll` já existe.

## 1. Ativar (uma vez)

1. Abra <https://github.com/angelitaaraujo/bancada/settings/pages>.
2. Em **Source**, escolha **Deploy from a branch**.
3. Em **Branch**, escolha **main** e a pasta **/ (root)**. Clique em **Save**.
4. Espere alguns minutos e abra <https://angelitaaraujo.github.io/bancada/>.

Depois disso, toda mudança na `main` é publicada sozinha.

## 2. Conferir (5 minutos)

- [ ] A página abre em um PC do laboratório e o ícone de Libras aparece.
- [ ] **Exemplos → Casa: DHCP e NAT**, vista **Tempo**, **Próximo passo explicado** funciona.
- [ ] **Salvar** baixa o arquivo e **Abrir** traz a rede de volta.

## 3. Antes da primeira atividade que vale nota

- [ ] **Chave da professora.** Hoje o app usa uma chave provisória, cuja parte privada não existe. A entrega cifrada com ela não pode ser decifrada. Abra `chaves.html` no repositório privado `bancada-professora`, gere o par, guarde a chave **privada** fora do git e cole só a **pública** na linha `CHAVE_PUBLICA_DA_PROFESSORA` de `js/entrega.js`.
- [ ] Faça uma entrega de teste e abra no `corretor.html`.
- [ ] Confira os preços em `js/precos.js`: são estimativas.

Para usar a Bancada em aula, sem nota, os passos 1 e 2 bastam.

## O que fica visível para todos

O repositório é público e o Pages publica todos os arquivos da `main`, incluindo a pasta `docs/`. Nunca coloque aqui gabaritos, chamados com resposta nem a chave privada.

## Se precisar tirar do ar

Na mesma página de configuração, abra o menu ao lado de "Your site is live" e escolha **Unpublish site**.
