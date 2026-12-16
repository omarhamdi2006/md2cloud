export default function Home() {
  const imgUrl = "/logo.png";
  const isFiles = true;

  // CONTENT WILL BE REPLACED WITH A REPRESENTATION OF THE THE FIRST LINES OF THE MARKDOWN FILE UNTIL A LIMIT ('....etc')
  const Files = [
    {
      id: 1,
      title: "First File",
      content: `Lorem ipsum dolor sit amet consectetur adipisicing elit. Nisi, animi. Explicabo necessitatibus deserunt molestias nihil sapiente velit assumenda nostrum saepe perspiciatis quo facilis quisquam sit nemo beatae, laborum ut delectus.`,
    },
    {
      id: 2,
      title: "Second File",
      content: `Lorem, ipsum dolor sit amet consectetur adipisicing elit. Sit modi, consequatur ullam unde 
      tenetur facere dicta dolore sapiente accusamus.`,
    },
  ];

  return (
    <>
      <main className="flex flex-col items-center justify-center">
        {/* Logo & message*/}
        <div className="logo w-60  flex">
          <img src={imgUrl} alt="logo" />
        </div>
        <div className="title mt-5 mb-10">
          <h1>
            Organize your <span className="text-red-600">Markdown</span> and
            <span className="text-red-600"> text </span>
            files in one place
          </h1>
        </div>

        {isFiles ? (
          <FileList files={Files} />
        ) : (
          <div className="text-center">
            <p
              className="
            text-red-600 text-xl italic "
            >
              {" "}
              // no Markdown or Text files found //
            </p>
            <p className="text-red-600 text-xl italic underline  cursor-pointer hover:text-red-300 ">
              {" "}
              Upload a File
            </p>
          </div>
        )}
      </main>

      <footer>
        <ul className="text-black/50 font-mono text-center">
          <li>Created by Omar Hamdy</li>
          <li className="text-red-700/60 underline ">
            <a href="https://github.com/omarhamdi2006" target="_blank">
              GitHub
            </a>
          </li>
        </ul>
      </footer>
    </>
  );
}

// INTERFACES FOR FILE OBJECTS
// EDIT THEM AFTER LINKING BACKEND

// FileArrayProp -> File,singleFileProp

// single file element defining
interface File {
  id: number;
  content: string;
  title: string;
}

// file array which will be passed to FileList component
interface FileArrayProp {
  files: File[];
}

interface singleFileProp {
  file: File;
}

function FileList({ files }: FileArrayProp) {
  return (
    <>
      <div className="w-full flex flex-col items-start justify-center px-10 m-5 gap-5">
        {files.map((file) => (
          <FileCard key={file.id} file={file} />
        ))}
      </div>
    </>
  );
}

function FileCard({ file }: singleFileProp) {
  return (
    <>
      <div className="fileCard w-full flex items-center justify-between">
        <div className="text  min-w-0 max-w-250">
          <p className="font-bold text-2xl">{file.title}</p>
          <p className=" line-clamp-2 opacity-70">
            <i>Preview : </i>
            {file.content}
          </p>
        </div>
        <div className="btn bg-green-600 text-white p-2 rounded-md hover:bg-green-500 hover:text-white/80 cursor-pointer">
          <p>Download</p>
        </div>
      </div>
    </>
  );
}
