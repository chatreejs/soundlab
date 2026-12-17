import React from 'react';
import styled from 'styled-components';

import { environmentFor, environmentLabel } from './environment';

const Badge = styled.span`
  background: #fa3e3e;
  color: #fff;
  font-size: 10px;
  font-weight: bold;
  line-height: 1.6;
  padding: 0 8px;
  border-radius: 4px;
  align-self: flex-start;
  margin: 18px 0 0 -6px;
  user-select: none;
`;

const LABEL = environmentLabel(environmentFor(window.location.hostname));

/** Shows LOCAL or BETA next to the logo, and nothing in production */
const EnvBadge: React.FC = () => (LABEL ? <Badge>{LABEL}</Badge> : null);

export default EnvBadge;
