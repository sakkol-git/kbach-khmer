# The API for a public demo: the catalog plus Studio behind an access code, with SVG conversion.
# Not for production, which uses the Dockerfile beside this one. Build it from the repository root,
# because conversion needs the JavaScript packages:
#
#   docker build -t khmercanvas-api-demo -f apps/api/demo.Dockerfile .

FROM node:26-slim AS packages
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/kbach-khmer packages/kbach-khmer
COPY packages/svg-import packages/svg-import
RUN npm install --global "$(node -p 'require("./package.json").packageManager.split("+")[0]')" \
  && pnpm install --frozen-lockfile --filter kbach-khmer --filter kbach-khmer-svg-import \
  && pnpm --filter kbach-khmer --filter kbach-khmer-svg-import build
# Only what conversion loads: the built packages and the importer's XML parser.
RUN mkdir -p /out/kbach-khmer /out/svg-import/node_modules \
  && cp -r packages/kbach-khmer/dist packages/kbach-khmer/package.json /out/kbach-khmer/ \
  && cp -r packages/svg-import/dist packages/svg-import/package.json /out/svg-import/ \
  && ln -s ../../kbach-khmer /out/svg-import/node_modules/kbach-khmer \
  && saxes="$(realpath packages/svg-import/node_modules/saxes)" \
  && cp -r "$saxes" /out/svg-import/node_modules/saxes \
  && cp -rL "$(dirname "$saxes")/xmlchars" /out/svg-import/node_modules/xmlchars

FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY apps/api/.mvn .mvn
COPY apps/api/mvnw apps/api/pom.xml ./
RUN ./mvnw --batch-mode --no-transfer-progress dependency:go-offline
COPY apps/api/src src
RUN ./mvnw --batch-mode --no-transfer-progress package -Dmaven.test.skip=true \
  && cp target/api-*.jar api.jar

FROM eclipse-temurin:21-jre
# The bridge finds the packages by the repository's layout.
WORKDIR /app/apps/api
# Node.js needs libatomic, which this image does not have.
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --no-create-home api
COPY --from=packages /usr/local/bin/node /usr/local/bin/node
COPY --from=packages /out /app/packages
COPY apps/api/node node
COPY --from=build /build/api.jar api.jar
USER api
ENV SPRING_PROFILES_ACTIVE=demo \
  JAVA_TOOL_OPTIONS="-Xmx192m -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "api.jar"]
