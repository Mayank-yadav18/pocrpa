# ---- Stage 1: build the jar (Maven + JDK 21) ----------------------------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B clean package -DskipTests

# ---- Stage 2: tiny runtime image (JRE 21 only) --------------------------
FROM eclipse-temurin:21-jre
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data/uploads /data/logs
WORKDIR /app
COPY --from=build /build/target/pocrpa-backend-*.jar app.jar
# Runs as root inside the container so the mounted uploads/logs folders are always writable
# (simplest for laptop -> server moves). Hardening option: see docs/PRODUCTION_CHECKLIST.md
EXPOSE 8080
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75"
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD curl -fs http://localhost:8080/actuator/health || exit 1
ENTRYPOINT ["sh","-c","exec java $JAVA_OPTS -jar app.jar"]
