export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error("Сервер ответил с ошибкой");
  }
  return (await response.json()) as T;
}

export async function postJson(path: string): Promise<Response> {
  return fetch(path, { method: "POST" });
}
