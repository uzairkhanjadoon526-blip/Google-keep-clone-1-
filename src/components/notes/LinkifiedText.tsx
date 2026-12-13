'use client';

import React from 'react';
import { parseTextWithLinks } from '@/lib/utils/linkify';
import { cn } from '@/lib/utils/cn';

interface LinkifiedTextProps {
  text: string;
  className?: string;
}

/**
 * Renders plain text with safe clickable HTTP(S) hyperlinks that don't hijack parent card clicks.
 */
export function LinkifiedText({ text, className }: LinkifiedTextProps) {
  const segments = parseTextWithLinks(text);

  return (
    <span className={cn('whitespace-pre-wrap break-words', className)}>
      {segments.map((segment, index) =>
        segment.type === 'url' ? (
          <a
            key={`${index}-${segment.value}`}
            href={segment.value}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-blue-600 underline decoration-blue-600/50 underline-offset-2 hover:decoration-blue-600 dark:text-blue-400 dark:decoration-blue-400/50"
          >
            {segment.value}
          </a>
        ) : (
          <React.Fragment key={index}>{segment.value}</React.Fragment>
        )
      )}
    </span>
  );
}
