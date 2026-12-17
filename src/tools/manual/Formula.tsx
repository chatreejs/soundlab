import { Typography } from 'antd';
import styled from 'styled-components';

const { Text } = Typography;

const FormulaBox = styled.div`
  margin: 12px 0;
  padding: 14px 16px;
  border-radius: 8px;
  background: var(--sl-fill);
  color: var(--sl-text);
  font-family:
    'Cambria Math', 'STIX Two Math', 'Latin Modern Math', 'Times New Roman',
    serif;
  font-size: 19px;
  line-height: 1.6;
  text-align: center;
  white-space: nowrap;
  overflow-x: auto;

  @media (max-width: 575px) {
    padding: 12px;
    font-size: 16px;
    text-align: left;
  }

  i {
    font-style: italic;
    /* Room for an italic letter's overhang before a superscript */
    padding-right: 0.1em;
  }

  sub,
  sup {
    font-size: 0.7em;
  }
`;

/** A displayed equation, in a math font, scrolling sideways on a phone */
export const Formula: React.FC<React.PropsWithChildren> = ({ children }) => (
  <FormulaBox>{children}</FormulaBox>
);

const FracBox = styled.span`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  vertical-align: middle;
  margin: 0 3px;
  font-size: 0.92em;
  line-height: 1.25;

  > span:first-child {
    padding: 0 4px 1px;
    border-bottom: 1px solid currentColor;
  }

  > span:last-child {
    padding: 1px 4px 0;
  }
`;

/** A fraction inside a `Formula` */
export const Frac: React.FC<{ n: React.ReactNode; d: React.ReactNode }> = ({
  n,
  d,
}) => (
  <FracBox>
    <span>{n}</span>
    <span>{d}</span>
  </FracBox>
);

/** A square root over its content */
export const Sqrt: React.FC<React.PropsWithChildren> = ({ children }) => (
  <span style={{ whiteSpace: 'nowrap' }}>
    √
    <span style={{ borderTop: '1px solid currentColor', paddingTop: 1 }}>
      {children}
    </span>
  </span>
);

/** What each symbol in a formula means */
export const Where: React.FC<{
  items: [React.ReactNode, React.ReactNode][];
}> = ({ items }) => (
  <ul style={{ margin: '0 0 12px', paddingLeft: 20 }}>
    {items.map(([symbol, meaning], i) => (
      <li key={i}>
        <Text strong style={{ fontFamily: 'Cambria Math, serif' }}>
          {symbol}
        </Text>{' '}
        {meaning}
      </li>
    ))}
  </ul>
);
