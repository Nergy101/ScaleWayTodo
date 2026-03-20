terraform {
  required_providers {
    scaleway = {
      source  = "scaleway/scaleway"
      version = "~> 2.0"
    }
  }
  required_version = ">= 1.5.0"
}

provider "scaleway" {
  zone   = var.scw_zone
  region = var.scw_region
}

# Scaleway Managed PostgreSQL
resource "scaleway_rdb_instance" "main" {
  name                       = "${var.project_name}-db-${var.env}"
  node_type                  = "DB-DEV-S"
  engine                     = "PostgreSQL-15"
  is_ha_cluster              = false
  disable_backup             = false
  backup_schedule_frequency  = 24
  user_name                  = var.db_user
  password                   = var.db_password
  tags                       = ["env:${var.env}", "project:${var.project_name}"]
}

# Scaleway Container Registry Namespace
resource "scaleway_registry_namespace" "main" {
  name        = "${var.project_name}-registry-${var.env}"
  region      = var.scw_region
  is_public   = false
}

# Scaleway Serverless Container Namespace
resource "scaleway_container_namespace" "main" {
  name        = "${var.project_name}-ns-${var.env}"
  description = "Container namespace for ${var.project_name} (${var.env})"
  region      = var.scw_region
}

# Scaleway Serverless Container — API
resource "scaleway_container" "api" {
  name           = "${var.project_name}-api-${var.env}"
  namespace_id   = scaleway_container_namespace.main.id
  registry_image = "${scaleway_registry_namespace.main.endpoint}/${var.project_name}-api:${var.api_image_tag}"
  port           = 3001
  cpu_limit      = 1120
  memory_limit   = 1120
  min_scale      = 0
  max_scale      = 5

  environment_variables = {
    NODE_ENV = var.env
  }

  secret_environment_variables = {
    DATABASE_URL = "postgresql://${var.db_user}:${var.db_password}@${try(scaleway_rdb_instance.main.load_balancer[0].ip, "")}:${try(scaleway_rdb_instance.main.load_balancer[0].port, 5432)}/${var.db_name}"
  }

  # Workaround for Scaleway provider bug: secret_environment_variables are
  # write-only — the API never returns them, so Terraform can't reconcile the
  # plan and throws "inconsistent final plan". Ignoring changes prevents this
  # while keeping the value stored as a secret in Scaleway.
  lifecycle {
    ignore_changes = [secret_environment_variables]
  }
}

# Scaleway Serverless Container — UI
resource "scaleway_container" "ui" {
  name           = "${var.project_name}-ui-${var.env}"
  namespace_id   = scaleway_container_namespace.main.id
  registry_image = "${scaleway_registry_namespace.main.endpoint}/${var.project_name}-ui:${var.ui_image_tag}"
  port           = 3000
  cpu_limit      = 560
  memory_limit   = 256
  min_scale      = 0
  max_scale      = 5

  environment_variables = {
    NODE_ENV            = var.env
    NEXT_PUBLIC_API_URL = "https://${scaleway_container.api.domain_name}"
  }
}
