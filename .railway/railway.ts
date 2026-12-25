import { defineRailway, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "server";
export default defineRailway(() => {
  const server = service("server", {
    build: {
      buildCommand: "npm run build -w @church/server",
      buildEnvironment: "V3",
      builder: "RAILPACK",
    },
    start: "npm run start -w @church/server",
    healthcheck: "/health",
    preDeploy: "npm run db:deploy -w @church/server",
    replicas: { sfo: 1 },
  });

  return project("church-online", {
    variables: { managed: false },
    resources: [server],
  });
});
