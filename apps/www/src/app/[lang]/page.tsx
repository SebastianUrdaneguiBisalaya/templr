import { Navbar } from '@/features/navbar/components/navbar';

/** The landing page of Templr. Only the navbar for now: the sections will be added later. */
export default function LandingPage() {
	return (
		<>
			<Navbar />
			<main className='flex-1' />
		</>
	);
}
