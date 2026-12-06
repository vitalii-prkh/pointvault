// PointVault on Azure, everything in one resource group:
//   Container Apps (API, operator console, one-shot migration job), PostgreSQL Flexible Server,
//   Cosmos DB for MongoDB, Log Analytics + Application Insights.
// Deploy (main.bicepparam reads IMAGE_TAG, POSTGRES_ADMIN_PASSWORD and ALERT_EMAIL from the environment):
//   az deployment group create -g rg-pointvault-prod -p infra/main.bicepparam

@description('Region for every resource. Defaults to the resource group\'s region.')
param location string = resourceGroup().location

@description('Tag of all three images, e.g. 0.6.0. The API, the console and the migration job run the same version.')
param imageTag string

@description('Registry namespace that holds pointvault-api, pointvault-web and pointvault-migrate.')
param registry string = 'ghcr.io/vitalii-prkh'

@description('PostgreSQL major version.')
param postgresVersion string = '18'

@description('PostgreSQL admin password. Letters and digits only, so it goes into a URL without escaping.')
@secure()
@minLength(16)
param postgresAdminPassword string

@description('Where the failed-requests alert is emailed.')
param alertEmail string

var postgresAdminLogin = 'pvadmin'
// PostgreSQL and Cosmos DB names are global DNS names, so they get a suffix that is stable per resource group.
var suffix = uniqueString(resourceGroup().id)
// On every resource, so Cost Management can group by project and environment.
var tags = {
  project: 'pointvault'
  environment: 'prod'
}

// ---- Monitoring

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-pointvault'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-pointvault'
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logs.id
  }
}

// ---- PostgreSQL: the points ledger

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: 'psql-pointvault-${suffix}'
  location: location
  tags: tags
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    version: postgresVersion
    administratorLogin: postgresAdminLogin
    administratorLoginPassword: postgresAdminPassword
    storage: {
      storageSizeGB: 32
      autoGrow: 'Disabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: { mode: 'Disabled' }
    network: { publicNetworkAccess: 'Enabled' }
  }
}

resource postgresDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: postgres
  name: 'pointvault'
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

// Consumption Container Apps have no fixed outbound IP, so the server accepts connections from Azure services
// (the special 0.0.0.0 rule). TLS and the password still apply. See ADR-004.
resource postgresAllowAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: postgres
  name: 'AllowAllAzureServicesAndResourcesWithinAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
  dependsOn: [postgresDb] // one change at a time: the server rejects parallel updates
}

// ---- Cosmos DB for MongoDB: activity events

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2024-11-15' = {
  name: 'cosmos-pointvault-${suffix}'
  location: location
  tags: tags
  kind: 'MongoDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    enableFreeTier: true // 1000 RU/s and 25 GB free; one free-tier account per subscription
    apiProperties: { serverVersion: '6.0' }
    capabilities: [{ name: 'EnableMongo' }]
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: false
      }
    ]
    minimalTlsVersion: 'Tls12'
  }
}

resource cosmosDb 'Microsoft.DocumentDB/databaseAccounts/mongodbDatabases@2024-11-15' = {
  parent: cosmos
  name: 'pointvault'
  properties: {
    resource: { id: 'pointvault' }
    options: { throughput: 1000 } // shared by the collections, all of it inside the free tier
  }
}

// ---- Connection strings (secrets in the Container Apps, never outputs)

var postgresHost = postgres.properties.fullyQualifiedDomainName
// The app's pg driver verifies the server certificate with verify-full. The Prisma CLI ignores verify-full and
// would fall back to "prefer", so the migration job uses require, which it does enforce.
var databaseUrl = 'postgresql://${postgresAdminLogin}:${postgresAdminPassword}@${postgresHost}:5432/${postgresDb.name}?sslmode=verify-full'
var migrateDatabaseUrl = 'postgresql://${postgresAdminLogin}:${postgresAdminPassword}@${postgresHost}:5432/${postgresDb.name}?sslmode=require'
// Cosmos returns mongodb://...:10255/?ssl=true&replicaSet=globaldb&retrywrites=false&...; add the database name.
var mongodbUri = replace(cosmos.listConnectionStrings().connectionStrings[0].connectionString, '/?', '/${cosmosDb.name}?')

// ---- Container Apps

resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-pointvault'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-pointvault-api'
  location: location
  tags: tags
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3000
        allowInsecure: false
      }
      secrets: [
        { name: 'database-url', value: databaseUrl }
        { name: 'mongodb-uri', value: mongodbUri }
        { name: 'appinsights-connection-string', value: appInsights.properties.ConnectionString }
      ]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: '${registry}/pointvault-api:${imageTag}'
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'MONGODB_URI', secretRef: 'mongodb-uri' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', secretRef: 'appinsights-connection-string' }
            { name: 'OTEL_SERVICE_NAME', value: 'pointvault-api' }
          ]
          probes: [
            {
              type: 'Startup'
              httpGet: { path: '/healthz', port: 3000 }
              periodSeconds: 2
              failureThreshold: 30
            }
            {
              type: 'Liveness'
              httpGet: { path: '/healthz', port: 3000 }
              periodSeconds: 10
            }
            {
              type: 'Readiness'
              httpGet: { path: '/readyz', port: 3000 }
              periodSeconds: 10
            }
          ]
        }
      ]
      // Scale to zero when idle: no cost without traffic, a few seconds of cold start on the first request.
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

// The operator console. It calls the API server-side through the API's public URL; the browser never does.
resource web 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-pointvault-web'
  location: location
  tags: tags
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3001
        allowInsecure: false
      }
      secrets: [
        { name: 'appinsights-connection-string', value: appInsights.properties.ConnectionString }
      ]
    }
    template: {
      containers: [
        {
          name: 'web'
          image: '${registry}/pointvault-web:${imageTag}'
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            { name: 'API_URL', value: 'https://${api.properties.configuration.ingress.fqdn}' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', secretRef: 'appinsights-connection-string' }
            { name: 'OTEL_SERVICE_NAME', value: 'pointvault-web' }
          ]
          probes: [
            {
              type: 'Startup'
              httpGet: { path: '/healthz', port: 3001 }
              periodSeconds: 2
              failureThreshold: 30
            }
            {
              type: 'Liveness'
              httpGet: { path: '/healthz', port: 3001 }
              periodSeconds: 10
            }
          ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

resource migrate 'Microsoft.App/jobs@2024-03-01' = {
  name: 'caj-pointvault-migrate'
  location: location
  tags: tags
  properties: {
    environmentId: env.id
    configuration: {
      triggerType: 'Manual'
      manualTriggerConfig: {
        parallelism: 1
        replicaCompletionCount: 1
      }
      replicaTimeout: 300
      replicaRetryLimit: 0
      secrets: [
        { name: 'database-url', value: migrateDatabaseUrl }
      ]
    }
    template: {
      containers: [
        {
          name: 'migrate'
          image: '${registry}/pointvault-migrate:${imageTag}'
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            { name: 'DATABASE_URL', secretRef: 'database-url' }
          ]
        }
      ]
    }
  }
}

// ---- Alert: more than 5 failed requests (HTTP 5xx) within 5 minutes

resource alertGroup 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: 'ag-pointvault'
  location: 'global'
  tags: tags
  properties: {
    groupShortName: 'pointvault'
    enabled: true
    emailReceivers: [
      {
        name: 'owner'
        emailAddress: alertEmail
        useCommonAlertSchema: true
      }
    ]
  }
}

resource failedRequestsAlert 'Microsoft.Insights/metricAlerts@2018-03-01' = {
  name: 'alert-pointvault-failed-requests'
  location: 'global'
  tags: tags
  properties: {
    description: 'More than 5 failed requests (HTTP 5xx) in 5 minutes'
    severity: 2
    enabled: true
    scopes: [appInsights.id]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT5M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          criterionType: 'StaticThresholdCriterion'
          name: 'failed-requests'
          metricNamespace: 'microsoft.insights/components'
          metricName: 'requests/failed'
          operator: 'GreaterThan'
          threshold: 5
          timeAggregation: 'Count'
        }
      ]
    }
    actions: [{ actionGroupId: alertGroup.id }]
  }
}

output apiUrl string = 'https://${api.properties.configuration.ingress.fqdn}'
output webUrl string = 'https://${web.properties.configuration.ingress.fqdn}'
output postgresHost string = postgresHost
