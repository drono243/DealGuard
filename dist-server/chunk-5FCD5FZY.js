// src/server/apiUtils.ts
function sendJson(res, statusCode, data) {
  try {
    res.setHeader?.("Content-Type", "application/json");
  } catch {
  }
  if (typeof res.status === "function") {
    try {
      const chained = res.status(statusCode);
      if (chained && typeof chained.json === "function") {
        return chained.json(data);
      }
      if (chained && typeof chained.end === "function") {
        return chained.end(JSON.stringify(data));
      }
    } catch {
    }
  }
  if (typeof res.json === "function") {
    if (typeof res.status === "function") {
      try {
        res.status(statusCode);
      } catch {
      }
    } else {
      res.statusCode = statusCode;
    }
    return res.json(data);
  }
  res.statusCode = statusCode;
  if (typeof res.end === "function") {
    return res.end(JSON.stringify(data));
  }
  return data;
}
async function parseJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let data = "";
    req.on?.("data", (chunk) => {
      data += chunk;
    });
    req.on?.("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.("error", () => resolve({}));
  });
}

export {
  sendJson,
  parseJsonBody
};
