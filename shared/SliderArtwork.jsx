import './sliderArtwork.css';

export default function SliderArtwork({ src, alt = '', frameClass = '', ...imageProps }) {
  return <span className={`slider-artwork ${frameClass}`}>
    <img src={src} alt={alt} {...imageProps} />
  </span>;
}
