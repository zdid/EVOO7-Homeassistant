#/bin/sh
VERSION=`cat package.json | jq -r .version`
export VERSION
tsc
docker compose build 
docker push zdid2/evoo7-homeassistant:${VERSION}
echo "Docker build finished"
#