import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Course } from '@/lib/api';
import { Button } from '@/components/ui/button';
import EnrollmentModal from './EnrollmentModal';
import EditableCourseField from './visual-editor/EditableCourseField';
import { useVisualEditor } from '@/contexts/VisualEditorContext';
import { useAuth } from '@/contexts/AuthContext';

interface CourseCardProps {
  course: Course;
  index?: number;
}

export default function CourseCard({ course, index = 0 }: CourseCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isEditing } = useVisualEditor();
  const { isAdmin } = useAuth();
  const canEdit = isEditing && isAdmin;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: index * 0.1 }}
        viewport={{ once: true }}
        className="group bg-card rounded-2xl overflow-hidden shadow-card card-hover border border-border"
      >
        <Link to={`/curso/${course.slug}`} className="relative h-48 overflow-hidden block">
          <img
            src={course.image_url || 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=800&q=80'}
            alt={course.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />
          
        </Link>

        <div className="p-5 space-y-3">
          {canEdit ? (
            <EditableCourseField
              courseId={course.id}
              field="title"
              currentValue={course.title}
              as="h3"
              className="font-semibold text-card-foreground line-clamp-2"
            />
          ) : (
            <Link to={`/curso/${course.slug}`}>
              <h3 className="font-semibold text-card-foreground line-clamp-2 group-hover:text-primary transition-colors hover:underline cursor-pointer">
                {course.title}
              </h3>
            </Link>
          )}

          <div className="flex gap-2 pt-2">
            <Link to={`/curso/${course.slug}`} className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                Ver Detalhes
              </Button>
            </Link>
            <Button 
              variant="hero" 
              size="sm" 
              className="flex-1"
              onClick={() => setIsModalOpen(true)}
            >
              Inscreva-se
            </Button>
          </div>
        </div>
      </motion.div>

      <EnrollmentModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        course={course} 
      />
    </>
  );
}
