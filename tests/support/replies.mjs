export function answer(provider, body) {
  return {provider, body, status: 200};
}

export function refusal(provider, body, status) {
  return {provider, body, status};
}
