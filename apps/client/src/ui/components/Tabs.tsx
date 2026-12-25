import * as RadixTabs from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  items: TabItem[];
  defaultId?: string;
}

export function Tabs({ items, defaultId }: TabsProps) {
  return (
    <RadixTabs.Root defaultValue={defaultId ?? items[0]?.id}>
      <RadixTabs.List className="border-border-default mb-4 flex gap-1 border-b">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.id}
            value={item.id}
            className="text-text-muted data-[state=active]:text-text-primary data-[state=active]:border-accent-primary focus-visible:outline-border-focus min-h-11 cursor-pointer border-b-2 border-transparent px-2.5 font-semibold transition-colors focus-visible:outline-2"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.id}
          value={item.id}
          className="focus-visible:outline-border-focus focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
