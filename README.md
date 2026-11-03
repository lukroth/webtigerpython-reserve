# WebTigerPython

## 🌟 Overview

WebTigerPython is an <b>Educational Integrated Development Environment (IDE)</b> developed by the [ABZ](https://abz.inf.ethz.ch/) at ETH Zurich. It is designed to facilitate learning and teaching programming in Python, particularly for beginners. The IDE offers a user-friendly interface and a range of features tailored to educational needs.

## 📝 Documentation

**Full documentation** is available at: [https://docs.webtigerpython.ethz.ch/](https://docs.webtigerpython.ethz.ch/)

In the documentation, you will find:

- iframe integration instructions
- guidelines for teachers
- overview of features

<hr>

## 🛠 Recommended IDE Setup

### Primary Tools

| Tool                    | Purpose                         | Installation Link                                                                           |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- |
| <b>VS Code</b>          | Primary Development Environment | [Download](https://code.visualstudio.com/)                                                  |
| <b>Volar</b>            | Vue.js Language Support         | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Vue.volar)        |
| <b>Python Extension</b> | Python Language Support         | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ms-python.python) |

### Additional Recommended Plugins

| Plugin             | Use Case                         | Installation Link                                                                                      |
| ------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| <b>Docker</b>      | Deployment and Container Testing | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-docker) |
| <b>Live Server</b> | Iframe Testing                   | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer)       |
| <b>Playwright</b>  | Local Test Case Execution        | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=ms-playwright.playwright)    |

<hr>

## 🚀 Development Prerequisites

### System Requirements

- <b>Node.js</b>
- <b>Python 3</b>

### Branch Strategy

| Branch           | Purpose     | Deployment                                 |
| ---------------- | ----------- | ------------------------------------------ |
| `main`           | Production  | Directly deploys to production environment |
| `develop`        | Testing     | Deploys to test environment                |
| `feature/<name>` | Development | Triggers CI/CD tests                       |

**Important Development Guidelines:**

- Do not commit directly to `main` or `develop`
- Use merge requests from feature branches
- Commits trigger automated CI/CD pipeline processes

<hr>

## 🔧 Local Development

### Quick Start

```bash
# Install dependencies and build package
npm run setup

# Run development version
npm run dev
```

### Python Package Management

If changes in the Python files are made, the python package has to be rebuilt.

```bash
# Rebuild Python package
npm run buildpackage

# Automatic package rebuilding on changes
npm run hotreload
```

### Docker Deployment

The VANILLA_PYTHON argument decides if you want to build [WebTigerPython or WebEduPy](https://docs.webtigerpython.ethz.ch/teachers.html#the-tigerpython-dialect)

```bash
# Build Docker image
docker build -t wtp -f ./build/Dockerfile . --build-arg VANILLA_PYTHON=false

# Run Docker container
docker run -p 80:80 wtp
```

<hr>

## 🧪 Testing

### Playwright End-to-End Testing

```bash
# Install browser binaries
npx playwright install
```

```bash
# Run test cases
npm run playwright
```

### Iframe Testing

- Locate test HTML files in `tests/iframe/`
- Use Live Server plugin to test embedding
- Ensure WebTigerPython is running locally (`npm run dev`)

<hr>

## 🌐 Deployment

## Deployment Overview

| Environment | URL                                                                | Branch    | Deployment Type        |
| ----------- | ------------------------------------------------------------------ | --------- | ---------------------- |
| Production  | [webtigerpython.ethz.ch](https://webtigerpython.ethz.ch)           | `main`    | Automatically deployed |
| Production  | [webedupy.ethz.ch](https://webedupy.ethz.ch)                       | `main`    | Automatically deployed |
| Testing     | [test.webtigerpython.ethz.ch](https://test.webtigerpython.ethz.ch) | `develop` | Automatically deployed |
| Testing     | [test.webedupy.ethz.ch](https://test.webedupy.ethz.ch)             | `develop` | Automatically deployed |

### Deployment Process

- **Branches**:

  - The `main` branch is used for production deployments.
  - The `develop` branch is used for testing deployments.

- **Webhooks**:
  - Deployments are managed through [Webhooks](https://gitlab.inf.ethz.ch/prv-dkomm/projects/webtj-2/WebTJ/-/hooks) maintained by ISG.

### Summary of Deployments

- The **Production Environment** automatically deploys the `main` branch to both `webtigerpython.ethz.ch` and `webedupy.ethz.ch`.
- The **Testing Environment** automatically deploys the `develop` branch to both `test.webtigerpython.ethz.ch` and `test.webedupy.ethz.ch`.

<hr>

## 💻 Desktop app

To start the dev server together and a native window using electron, run the following instead of the standard dev script:

```
npm run dev:electron
```

### Building for production

The app can only be built for a specific platform if the script is run on the respective platform. To compile the web assets into an executable app bunde, run

```
npm run build:electron
```

Then, to package the compiled code with the electron binary into an installer, run

```
npm run make:electron --platform [darwin|win32|linux]
```

## 📄 Licensing

<b>WebTigerPython is released under the Mozilla Public License 2.0 (MPL-2.0)</b>

Unless otherwise specified in individual files or a separate LICENSE file:

- Project is licensed under MPL 2.0
- Individual components may have specific licensing noted at their source
- File-specific license headers take precedence

For full details, see the [Mozilla Public License 2.0](./LICENSE.md)

## 🤝 Supporters

<p align="center">
  <img src="public/assets/img/klett-logo.svg" alt="Klett" height="50"/>
  <img src="public/assets/img/ethz_logo_white.svg" alt="ETH Zurich" height="50"/>
  <img src="public/assets/img/abz-web-logo.png" alt="ABZ" height="50"/>
  <img src="public/assets/img/algodi-logo-darkmode-en.png" alt="algodi" height="50"/>
</p>
