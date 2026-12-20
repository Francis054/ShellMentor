/* Renders parseMarkdown's tree as React elements. React escapes every string;
 * there is no dangerouslySetInnerHTML anywhere in this component. */
import Box from '@mui/material/Box';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import { parseMarkdown, type Block, type Inline } from '../lib/markdown';

function renderInline(nodes: Inline[], keyPrefix = 'i'): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{node.text}</Fragment>;
      case 'code':
        return <code key={key}>{node.text}</code>;
      case 'strong':
        return <strong key={key}>{renderInline(node.children, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInline(node.children, key)}</em>;
      case 'br':
        return <br key={key} />;
      case 'link':
        if (node.href.startsWith('/')) {
          return (
            <RouterLink key={key} to={node.href}>
              {renderInline(node.children, key)}
            </RouterLink>
          );
        }
        return (
          <a key={key} href={node.href} target="_blank" rel="noopener noreferrer">
            {renderInline(node.children, key)}
          </a>
        );
      default:
        return null;
    }
  });
}

function renderBlocks(blocks: Block[], headingOffset: number, keyPrefix = 'b'): ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (block.type) {
      case 'heading': {
        const level = Math.min(6, block.level + headingOffset);
        const Tag = `h${level}` as 'h2';
        return <Tag key={key}>{renderInline(block.children, key)}</Tag>;
      }
      case 'paragraph':
        return <p key={key}>{renderInline(block.children, key)}</p>;
      case 'list': {
        const items = block.items.map((item, n) => <li key={`${key}-${n}`}>{renderInline(item, `${key}-${n}`)}</li>);
        return block.ordered ? (
          <ol key={key} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={key}>{items}</ul>
        );
      }
      case 'code':
        return (
          <pre key={key} className="code-block" data-lang={block.lang || undefined}>
            <code>{block.text}</code>
          </pre>
        );
      case 'quote':
        return <blockquote key={key}>{renderBlocks(block.children, headingOffset, key)}</blockquote>;
      case 'hr':
        return <hr key={key} />;
      default:
        return null;
    }
  });
}

interface MarkdownProps {
  source: string;
  /** Shift heading levels down so a document's "#" never competes with the page h1. */
  headingOffset?: number;
  className?: string;
}

export default function Markdown({ source, headingOffset = 1, className }: MarkdownProps) {
  const blocks = useMemo(() => parseMarkdown(source || ''), [source]);
  return <Box className={['md', className].filter(Boolean).join(' ')}>{renderBlocks(blocks, headingOffset)}</Box>;
}
