using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
    services = [(name = "codenames", worker = (
        compatibilityDate = "2026-12-16",
        modules = [
            (name = "api/main.js", esModule = embed "main.js"),
            (name = "js/game.js", esModule = embed "../js/game.js"),
            (name = "data/words.json", text = embed "../data/words.json")
        ],
        bindings = [(name = "ROOMS", durableObjectNamespace = "Room")],
        durableObjectNamespaces = [(className = "Room", uniqueKey = "codenames-local", enableSql = true)],
        durableObjectStorage = (localDisk = "storage"),
    )), (name = "storage", disk = (writable = true))],
    sockets = [(name = "http", address = "127.0.0.1:8787", http = (), service = "codenames")],
);
