# SkinLabs - Hide Locked & Show Custom Skins

[English](README.md) | **Português (Brasil)**

Plugin do Pengu Loader desenvolvido por Miyzuu para o carrossel de skins da seleção de campeões do League of Legends.

![Antes e depois](screenshots/preview.png)

## Funcionalidades

- Ocultar as skins oficiais que você não possui.
- Manter a skin base e as skins adquiridas visíveis no carrossel.
- Exibir skins customizadas da comunidade diretamente no carrossel nativo.
- Agrupar os cromas customizados com suas respectivas skins.

## Requisitos e instalação

- Pengu Loader (a integração foi desenvolvida com base na versão 1.1.6).
- Cliente do League of Legends.
- [Aplicativo complementar SkinLabs](https://github.com/Miyzuu/SkinLabs) para usar as skins customizadas.

1. Baixe o ZIP do plugin na [release mais recente](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/releases/latest).
2. Para as skins customizadas, instale e abra o aplicativo SkinLabs.
3. Extraia a pasta `SkinLabs` para a pasta `plugins` do Pengu Loader, sem renomeá-la.
4. Reinicie o cliente do League of Legends.

O SkinLabs pode instalar ou atualizar a integração automaticamente. Não instale duas cópias do plugin. A configuração de conexão local é gerada pelo aplicativo; nunca copie a configuração de outra pessoa.

## Configurações

O filtro de skins bloqueadas é ativado por padrão. Gerencie o filtro e a biblioteca de skins customizadas pelo SkinLabs.

## Desenvolvimento

O código e os testes são derivados do [SkinLabs v0.3.11](https://github.com/Miyzuu/SkinLabs/tree/v0.3.11/plugin). Execute `node --test SkinLabs/test.mjs` e `node --check SkinLabs/index.js` para validar o JavaScript.

Créditos: SkinLabs, de Miyzuu, baseado no Magnolia (MIT); integração com a seleção de campeões inspirada no Rose (MIT). O Pengu Loader (MIT) fornece o ambiente de execução do plugin. Consulte a licença original em [LICENSE](LICENSE).

## Suporte

Dúvidas ou problemas? Abra uma [issue no GitHub](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/issues) ou responda no tópico do Discord.

Projeto de fã não oficial e sem vínculo com a Riot Games. O aplicativo complementar modifica arquivos locais do jogo e pode apresentar riscos de compatibilidade ou sanções à conta. O plugin não concede a propriedade de skins pagas da Riot. Use por sua conta e risco.
