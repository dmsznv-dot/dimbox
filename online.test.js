const test = require("node:test");
const assert = require("node:assert/strict");
const { access } = require("./online");
test("Онлайн — новый ключ на запуск, инвайт не даёт прав ведущего", () => {
  const room = access();
  function role(auth) {
    const socket = { handshake: { auth }, data: {} };
    let result;
    room.authorize(socket, (err) => {
      result = err
        ? "blocked"
        : socket.data.viewer
          ? "viewer"
          : socket.data.host
            ? "host"
            : "player";
    });
    return result;
  }
  assert.equal(role({ host: true }), "blocked");
  assert.equal(role({ invite: access().invite }), "blocked");
  assert.equal(role({ invite: room.invite, host: true }), "player");
  assert.equal(
    role({ invite: room.invite, watch: true, host: true }),
    "viewer",
  );
  assert.equal(role({ admin: room.admin, host: true }), "host");
});
