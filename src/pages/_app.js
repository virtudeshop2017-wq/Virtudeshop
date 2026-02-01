import '../css/main.css';
import SecretAccessButton from '../components/editor/SecretAccessButton';
import EditorRuntime from '../components/editor/EditorRuntime';

export default function MyApp({ Component, pageProps }) {
    return (
        <>
            <Component {...pageProps} />
            <SecretAccessButton />
            <EditorRuntime />
        </>
    );
}
