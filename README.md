# SkinLabs - Hide Locked & Show Custom Skins

A Pengu Loader plugin by Miyzuu for the League of Legends champion select carousel.

Plugin do Pengu Loader desenvolvido por Miyzuu para o carrossel de skins da seleção de campeões do League of Legends.

![Before and after / Antes e depois](screenshots/preview.png)

## Features

- Hide unowned official skins from champion select.
- Keep the base skin and owned skins visible.
- Display community-made custom skins directly in the native carousel.
- Group custom chromas with their corresponding skins.

## Funcionalidades

- Oculta skins oficiais não adquiridas na seleção de campeões.
- Mantém a skin base e as skins que você possui visíveis.
- Exibe skins customizadas da comunidade diretamente no carrossel nativo.
- Agrupa cromas customizados com suas respectivas skins.

## Install

1. Download the plugin ZIP from the [latest release](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/releases/latest).
2. For custom skins, install and open the [SkinLabs companion app](https://github.com/Miyzuu/SkinLabs).
3. Extract the `SkinLabs` folder into your Pengu Loader `plugins` folder. Keep its name unchanged. If SkinLabs already installed the integration, do not install a second copy.
4. Restart the League client.

## Instalação

1. Baixe o ZIP do plugin na [release mais recente](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/releases/latest).
2. Para usar skins customizadas, instale e abra o [aplicativo SkinLabs](https://github.com/Miyzuu/SkinLabs).
3. Extraia a pasta `SkinLabs` para a pasta `plugins` do Pengu Loader, sem renomeá-la. Se a integração já estiver instalada pelo aplicativo, não instale outra cópia.
4. Reinicie o cliente do League of Legends.

## Settings

The locked-skins filter is enabled by default. Manage the filter and custom skin library through SkinLabs.

## Configurações

O filtro de skins bloqueadas é ativado por padrão. Gerencie o filtro e a biblioteca de skins customizadas pelo SkinLabs.

## Support

Questions or bugs? Reply in the forum thread or [open a GitHub issue](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/issues).

## Suporte

Dúvidas ou problemas? Responda no tópico ou [abra uma issue no GitHub](https://github.com/Miyzuu/SkinLabs-Hide-Locked-and-Show-Custom-Skins/issues).

**Note:** Custom skins require the companion app, which modifies local game files. This is an unofficial project and does not grant ownership of paid Riot skins. Use at your own risk.

**Atenção:** As skins customizadas exigem o aplicativo complementar, que modifica arquivos locais do jogo. O projeto é não oficial e não concede a propriedade de skins pagas da Riot. Use por sua conta e risco.

## Requirements

- Pengu Loader (the integration was developed around version 1.1.6).
- League of Legends.
- SkinLabs companion app for custom skins. It creates its local bridge dynamically; do not copy anyone else's bridge configuration.

## Requisitos

- Pengu Loader (a integração foi desenvolvida com base na versão 1.1.6).
- League of Legends.
- Aplicativo SkinLabs para skins customizadas. Ele gera a configuração de conexão local automaticamente; não copie a configuração de outra pessoa.

## Development

Source and tests are derived from [SkinLabs v0.3.11](https://github.com/Miyzuu/SkinLabs/tree/v0.3.11/plugin). Run `node --test SkinLabs/test.mjs` and `node --check SkinLabs/index.js` to verify the JavaScript.

## Desenvolvimento

O código e os testes são derivados do [SkinLabs v0.3.11](https://github.com/Miyzuu/SkinLabs/tree/v0.3.11/plugin). Execute `node --test SkinLabs/test.mjs` e `node --check SkinLabs/index.js` para validar o JavaScript.

## Credits

SkinLabs by Miyzuu, built on Magnolia (MIT); champion-select integration inspired by Rose (MIT). Pengu Loader (MIT) provides the plugin runtime. See [LICENSE](LICENSE).

## Créditos

SkinLabs, de Miyzuu, baseado no Magnolia (MIT); integração com a seleção de campeões inspirada no Rose (MIT). O Pengu Loader (MIT) fornece o ambiente de execução do plugin. Consulte [LICENSE](LICENSE).
