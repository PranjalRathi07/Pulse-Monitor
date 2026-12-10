import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";

export function useMonitors() {
  return useQuery({
    queryKey: ["monitors"],
    queryFn: () => apiFetch("/api/monitors"),
    select: (data) => data.monitors ?? data.monitor ?? [],
    refetchInterval: 10_000,
  });
}

export function useMonitorDetail(id) {
  return useQuery({
    queryKey: ["monitors", String(id)],
    queryFn: () => apiFetch(`/api/monitors/${id}`),
    enabled: Boolean(id),
    refetchInterval: 10_000,
  });
}

export function useCreateMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      apiFetch("/api/monitors", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["monitors"] });
    },
  });
}

export function useUpdateMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) =>
      apiFetch(`/api/monitors/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ["monitors"] });
      queryClient.invalidateQueries({ queryKey: ["monitors", String(variables.id)] });
    },
  });
}

export function useDeleteMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      apiFetch(`/api/monitors/${id}`, {
        method: "DELETE",
      }),
    onSuccess: (_res, id) => {
      queryClient.invalidateQueries({ queryKey: ["monitors"] });
      queryClient.removeQueries({ queryKey: ["monitors", String(id)] });
    },
  });
}
