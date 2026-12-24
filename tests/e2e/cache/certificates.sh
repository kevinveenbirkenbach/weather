#!/usr/bin/env bash
set -euo pipefail

tls="$1"
umask 022
mkdir -p "$tls/live/weather.proof.example"

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 -subj "/CN=Invented test CA" \
  -keyout "$tls/ca.key" -out "$tls/ca.crt"

issue() {
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=$3" -keyout "$1" -out "$tls/request.csr"
  openssl x509 -req -in "$tls/request.csr" -CA "$tls/ca.crt" -CAkey "$tls/ca.key" -days 2 -out "$2" \
    -extfile <(printf 'subjectAltName=%s\n' "$4")
}

issue "$tls/service.key" "$tls/service.crt" "Invented weather services" \
  "DNS:api.open-meteo.com,DNS:customer-api.open-meteo.com,DNS:api.brightsky.dev,DNS:api.openweathermap.org"
issue "$tls/live/weather.proof.example/privkey.pem" "$tls/live/weather.proof.example/fullchain.pem" "weather.proof.example" \
  "DNS:weather.proof.example,DNS:www.proof.example"
rm "$tls/ca.key" "$tls/request.csr"
