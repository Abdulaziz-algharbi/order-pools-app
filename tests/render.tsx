/* eslint-disable react-refresh/only-export-components */
// Testing Library, with every render inside a fresh React Query cache (and
// no retries, so a failure shows at once). Import from here instead of
// "@testing-library/react" for anything that loads data.
import {
  render as baseRender,
  renderHook as baseRenderHook,
  type RenderHookOptions,
  type RenderOptions,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Fragment, type ComponentType, type ReactElement, type ReactNode } from "react";
import { createQueryClient } from "@/lib/query-client";

export * from "@testing-library/react";

function withQueries(Inner: ComponentType<{ children: ReactNode }> = Fragment) {
  const client = createQueryClient();
  client.setDefaultOptions({
    ...client.getDefaultOptions(),
    queries: { ...client.getDefaultOptions().queries, retry: false },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Inner>{children}</Inner>
    </QueryClientProvider>
  );
}

export function render(ui: ReactElement, options: RenderOptions = {}) {
  return baseRender(ui, { ...options, wrapper: withQueries(options.wrapper as ComponentType<{ children: ReactNode }>) });
}

export function renderHook<Result, Props>(hook: (props: Props) => Result, options: RenderHookOptions<Props> = {}) {
  return baseRenderHook(hook, {
    ...options,
    wrapper: withQueries(options.wrapper as ComponentType<{ children: ReactNode }>),
  });
}
