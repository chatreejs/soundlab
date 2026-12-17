import { Card, Typography } from 'antd';
import styled from 'styled-components';

const { Text } = Typography;

/**
 * Always two lines tall, so a live description that changes length never
 * changes the card's height and moves the content below it.
 */
const Description = styled(Text)`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  min-height: calc(2 * 1.5em);
  line-height: 1.5;
  font-size: 13px;
`;

const Value = styled.div`
  font-size: 24px;
  font-weight: 600;
  line-height: 1.3;
  margin: 4px 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

interface StatCardProps {
  title: React.ReactNode;
  value: React.ReactNode;
  /** A short line under the value */
  description?: React.ReactNode;
  extra?: React.ReactNode;
}

/** A headline number with its label */
const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  description,
  extra,
}) => (
  <Card size="small" style={{ height: '100%' }}>
    <Text type="secondary">{title}</Text>
    <Value>{value}</Value>
    <Description type="secondary">{description}</Description>
    {extra}
  </Card>
);

export default StatCard;
