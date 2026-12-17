import { Typography } from 'antd';
import styled from 'styled-components';

const { Title } = Typography;

const Wrapper = styled.section`
  /* Clear the sticky header when the table of contents jumps here */
  scroll-margin-top: 80px;
  padding-bottom: 8px;

  & + & {
    margin-top: 24px;
    padding-top: 24px;
    border-top: 1px solid var(--sl-border);
  }
`;

export interface ISectionInfo {
  id: string;
  title: string;
}

/** One topic of the manual, with an id for the table of contents */
const Section: React.FC<React.PropsWithChildren<ISectionInfo>> = ({
  id,
  title,
  children,
}) => (
  <Wrapper id={id}>
    <Title level={3} style={{ marginTop: 0 }}>
      {title}
    </Title>
    {children}
  </Wrapper>
);

export default Section;
