import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
// sample app changes made
export function App() {
  return <RouterProvider router={router} />;
}
