FROM node:20-bookworm-slim AS builder

WORKDIR /app

ARG CI_DOT_ENV
ENV CI_DOT_ENV=${CI_DOT_ENV}
ARG VANILLA_PYTHON
ENV VANILLA_PYTHON=${VANILLA_PYTHON}
ENV CI=true
RUN echo -n "${CI_DOT_ENV}" | base64 -d > /app/.env
RUN echo "VITE_VANILLA_PYTHON=${VANILLA_PYTHON}" >> /app/.env

RUN apt-get update && \
  apt-get install --no-install-recommends -y \
  git \
  bash \
  python3 \
  python3-pip \
  python-is-python3 \
  python3-venv \
  xz-utils

# a few environment variables to make NPM installs easier
# good colors for most applications
ENV TERM=xterm
# avoid million NPM install messages
ENV npm_config_loglevel=warn
# allow installing when the main user is root
ENV npm_config_unsafe_perm=true

ADD . .
# for WebEduPy a separate html file should be used so icon / title etc are different
RUN if [ "$VANILLA_PYTHON" = "true" ]; then \
  mv /app/indexWEP.html /app/index.html; \
  fi

RUN npm run setup
RUN npm run build

FROM nginx:alpine
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist/ /usr/share/nginx/html