# The public catalog API, for deployment. Build it with apps/api as the context:
#
#   docker build -t khmercanvas-api apps/api
#
# Studio stays closed in this image (see application-production.yaml), and catalog reads never
# convert SVG files, so Node.js and the JavaScript packages are left out.

FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw --batch-mode --no-transfer-progress dependency:go-offline
COPY src src
RUN ./mvnw --batch-mode --no-transfer-progress package -Dmaven.test.skip=true \
  && cp target/api-*.jar api.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --no-create-home api
COPY --from=build /build/api.jar api.jar
USER api
# A fixed heap keeps the whole process under 512 MB, also on hosts that bill for memory used or
# report the machine's memory instead of the container's.
ENV SPRING_PROFILES_ACTIVE=production \
  JAVA_TOOL_OPTIONS="-Xmx192m -XX:+UseSerialGC"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "api.jar"]
