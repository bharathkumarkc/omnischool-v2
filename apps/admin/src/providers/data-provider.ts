import type { DataProvider } from "@refinedev/core";
import { http } from "../lib/api";

/**
 * Resource-name → REST path mapper. By default we send the resource name
 * straight through (`/api/<resource>`) which works for most CRUD endpoints.
 * Special cases like the admissions Kanban override the path explicitly.
 */
const PATH_MAP: Record<string, string> = {
  leads: "/admissions/leads",
};

const path = (resource: string) => PATH_MAP[resource] ?? `/${resource}`;

export const dataProvider: DataProvider = {
  getApiUrl: () => http.defaults.baseURL ?? "",

  async getList({ resource, pagination, filters, sorters }) {
    const params: Record<string, string | number | boolean> = {};
    if (pagination?.current && pagination?.pageSize) {
      params.page = pagination.current;
      params.pageSize = pagination.pageSize;
    }
    for (const f of filters ?? []) {
      if ("field" in f && f.value != null) params[f.field] = f.value;
    }
    for (const s of sorters ?? []) {
      params.sort = `${s.field}:${s.order}`;
    }
    const { data } = await http.get(path(resource), { params });
    return { data: Array.isArray(data) ? data : data.items ?? [], total: data.total ?? data.length ?? 0 };
  },

  async getOne({ resource, id }) {
    const { data } = await http.get(`${path(resource)}/${id}`);
    return { data };
  },

  async create({ resource, variables }) {
    const { data } = await http.post(path(resource), variables);
    return { data };
  },

  async update({ resource, id, variables }) {
    const { data } = await http.patch(`${path(resource)}/${id}`, variables);
    return { data };
  },

  async deleteOne({ resource, id }) {
    const { data } = await http.delete(`${path(resource)}/${id}`);
    return { data };
  },

  async custom({ url, method, payload, query }) {
    const { data } = await http.request({ url, method, data: payload, params: query });
    return { data };
  },
};
