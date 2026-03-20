output "api_url" {
  description = "Scaleway Serverless Container URL for the API"
  value       = scaleway_container.api.domain_name
}

output "ui_url" {
  description = "Scaleway Serverless Container URL for the UI"
  value       = scaleway_container.ui.domain_name
}

output "registry_endpoint" {
  description = "Scaleway Container Registry endpoint"
  value       = scaleway_registry_namespace.main.endpoint
}

output "db_endpoint" {
  description = "Scaleway Managed Database endpoint"
  value       = try("${scaleway_rdb_instance.main.load_balancer[0].ip}:${scaleway_rdb_instance.main.load_balancer[0].port}", null)
  sensitive   = true
}
