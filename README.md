# SkinLabs - Hide Locked & Show Custom Skins

**English** | [Português (Brasil)](README.pt-BR.md)

A Pengu Loader plugin by Miyzuu for the League of Legends champion select carousel.

![Before and after](screenshots/preview.png)

See [PENGU.md](PENGU.md) for features and installation.

## Requirements

- Pengu Loader (the integration was developed around version 1.1.6).
- League of Legends client.
- [SkinLabs](https://github.com/Miyzuu/SkinLabs) companion app for loading community-made custom skins. The app creates its local bridge dynamically. The plugin must stay in the `SkinLabs` folder; do not copy anyone else's bridge configuration.

Do not load two copies of the same plugin. The companion app may install or update the plugin itself.

## Development

Source and tests are derived from [SkinLabs v0.3.11](https://github.com/Miyzuu/SkinLabs/tree/v0.3.11/plugin). Run `node --test SkinLabs/test.mjs` and `node --check SkinLabs/index.js` to verify the JavaScript.

Credits: SkinLabs by Miyzuu, built on Magnolia (MIT); champion-select integration inspired by Rose (MIT). Pengu Loader (MIT) provides the plugin runtime. See LICENSE for the original license.

This is an unofficial fan project. It is not endorsed by Riot Games. The companion app modifies game files and may carry account or compatibility risks; no guarantee of safety or ban-free use is made.
