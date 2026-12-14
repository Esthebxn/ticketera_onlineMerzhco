import { Link, useLocation } from 'react-router-dom';

export default function EventLink({ state, ...props }) {
  const { pathname, search } = useLocation();
  const filteredHome = pathname === '/' && /[?&](q|ciudad|fecha)=/.test(search);
  return <Link {...props} state={filteredHome ? { ...state, homeSearch: search } : state} />;
}
