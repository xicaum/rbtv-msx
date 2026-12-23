/* Cliente de dados Xtream (camada pura, sem rede). Usado pelo fork Vendata MSX.
 * Não guarda credenciais: elas chegam em tempo de execução, nunca no código. */

export interface XtreamCredentials {
    scheme: string;
    host: string;
    user: string;
    pass: string;
}

export interface XtreamAuth {
    authorized: boolean;
    status: string;
    expDate: number | null;
    maxConnections: number;
}

export interface XtreamCategory {
    categoryId: string;
    categoryName: string;
}

export interface XtreamLiveStream {
    streamId: string;
    name: string;
    icon: string;
    categoryId: string;
}

/* Lê a URL informada (get.php ou player_api.php) e devolve host, usuário e senha. */
export function parseXtreamUrl(input: string): XtreamCredentials | null {
    const match = /^(https?):\/\/([^\/?#]+)\/?[^?#]*\?(.*)$/i.exec((input || "").trim());
    if (match == null) {
        return null;
    }
    const params: { [key: string]: string } = {};
    const parts = match[3].split("&");
    for (let i = 0; i < parts.length; i++) {
        const eq = parts[i].indexOf("=");
        if (eq > 0) {
            try {
                params[decodeURIComponent(parts[i].substring(0, eq))] = decodeURIComponent(parts[i].substring(eq + 1));
            } catch (e) {
                return null;
            }
        }
    }
    if (!params["username"] || !params["password"]) {
        return null;
    }
    return {
        scheme: match[1].toLowerCase(),
        host: match[2],
        user: params["username"],
        pass: params["password"]
    };
}

export function buildApiUrl(c: XtreamCredentials, action?: string, extra?: { [key: string]: string }): string {
    let url = c.scheme + "://" + c.host + "/player_api.php?username=" + encodeURIComponent(c.user) + "&password=" + encodeURIComponent(c.pass);
    if (action) {
        url += "&action=" + encodeURIComponent(action);
    }
    if (extra) {
        for (const key in extra) {
            if (extra.hasOwnProperty(key)) {
                url += "&" + encodeURIComponent(key) + "=" + encodeURIComponent(extra[key]);
            }
        }
    }
    return url;
}

export function buildLiveStreamUrl(c: XtreamCredentials, streamId: string, ext: "m3u8" | "ts"): string {
    return c.scheme + "://" + c.host + "/live/" + encodeURIComponent(c.user) + "/" + encodeURIComponent(c.pass) + "/" + encodeURIComponent(streamId) + "." + ext;
}

function asArray(json: unknown): any[] {
    return Array.isArray(json) ? json : [];
}

function str(v: any): string {
    return v == null ? "" : String(v);
}

export function parseAuth(json: any): XtreamAuth | null {
    const info = json && json.user_info;
    if (info == null) {
        return null;
    }
    const exp = Number(info.exp_date);
    return {
        authorized: Number(info.auth) === 1,
        status: str(info.status),
        expDate: isFinite(exp) && exp > 0 ? exp : null,
        maxConnections: Number(info.max_connections) || 0
    };
}

export function parseCategories(json: unknown): XtreamCategory[] {
    return asArray(json)
        .filter((c) => c != null && str(c.category_id) !== "")
        .map((c) => ({ categoryId: str(c.category_id), categoryName: str(c.category_name) }));
}

export function parseLiveStreams(json: unknown): XtreamLiveStream[] {
    return asArray(json)
        .filter((s) => s != null && str(s.stream_id) !== "")
        .map((s) => ({
            streamId: str(s.stream_id),
            name: str(s.name),
            icon: str(s.stream_icon),
            categoryId: str(s.category_id)
        }));
}
