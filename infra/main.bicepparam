using 'main.bicep'

// Values come from the environment, so nothing secret, personal or release-specific is committed.
param imageTag = readEnvironmentVariable('IMAGE_TAG')
param postgresAdminPassword = readEnvironmentVariable('POSTGRES_ADMIN_PASSWORD')
param alertEmail = readEnvironmentVariable('ALERT_EMAIL')
