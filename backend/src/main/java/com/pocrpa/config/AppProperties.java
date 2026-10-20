package com.pocrpa.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Type-safe view of the "app:" block in application.yml.
 * To add a new setting: add it to application.yml, then add a field here.
 */
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private final Jwt jwt = new Jwt();
    private final Storage storage = new Storage();
    private final Cors cors = new Cors();
    private final Seed seed = new Seed();
    private String baseUrl;
    private boolean registrationEnabled = true;
    private int maxFailedLogins = 5;
    private int lockoutMinutes = 15;

    public static class Jwt {
        private String secret;
        private long expiryMinutes = 480;
        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public long getExpiryMinutes() { return expiryMinutes; }
        public void setExpiryMinutes(long expiryMinutes) { this.expiryMinutes = expiryMinutes; }
    }

    public static class Storage {
        private String path;
        public String getPath() { return path; }
        public void setPath(String path) { this.path = path; }
    }

    public static class Cors {
        private String allowedOrigins;
        public String getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(String allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public static class Seed {
        private String adminEmployeeId;
        private String adminName;
        private String adminEmail;
        private String adminPassword;
        private boolean demoData;
        public String getAdminEmployeeId() { return adminEmployeeId; }
        public void setAdminEmployeeId(String v) { this.adminEmployeeId = v; }
        public String getAdminName() { return adminName; }
        public void setAdminName(String v) { this.adminName = v; }
        public String getAdminEmail() { return adminEmail; }
        public void setAdminEmail(String v) { this.adminEmail = v; }
        public String getAdminPassword() { return adminPassword; }
        public void setAdminPassword(String v) { this.adminPassword = v; }
        public boolean isDemoData() { return demoData; }
        public void setDemoData(boolean v) { this.demoData = v; }
    }

    public Jwt getJwt() { return jwt; }
    public Storage getStorage() { return storage; }
    public Cors getCors() { return cors; }
    public Seed getSeed() { return seed; }
    public String getBaseUrl() { return baseUrl; }
    public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
    public boolean isRegistrationEnabled() { return registrationEnabled; }
    public void setRegistrationEnabled(boolean v) { this.registrationEnabled = v; }
    public int getMaxFailedLogins() { return maxFailedLogins; }
    public void setMaxFailedLogins(int v) { this.maxFailedLogins = v; }
    public int getLockoutMinutes() { return lockoutMinutes; }
    public void setLockoutMinutes(int v) { this.lockoutMinutes = v; }
}
